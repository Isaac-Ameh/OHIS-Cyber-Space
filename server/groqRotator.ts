export interface GroqChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GroqCompletionOptions {
  systemPrompt: string;
  messages: GroqChatMessage[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}

export type GroqErrorCode =
  | 'NO_KEYS'
  | 'RATE_LIMITED'
  | 'AUTH_FAILED'
  | 'UPSTREAM_ERROR';

export class GroqRotatorError extends Error {
  code: GroqErrorCode;
  status?: number;

  constructor(code: GroqErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'GroqRotatorError';
    this.code = code;
    this.status = status;
  }
}

interface GroqKeySlot {
  label: string;
  key: string;
  cooldownUntil: number;
  lastLimitReason: string | null;
  consecutiveErrors: number;
  requestsServed: number;
  lastUsedAt: number;
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_FALLBACK_MODEL = 'llama-3.1-8b-instant';
const REQUEST_TIMEOUT_MS = 18_000;
const PROACTIVE_MIN_REMAINING_REQUESTS = 1;
const PROACTIVE_MIN_REMAINING_TOKENS = 1200;

let keySlots: GroqKeySlot[] = [];
let loadedSignature = '';
let activeCursor = 0;

/**
 * Parses Groq duration headers like "2m14.5s", "45s", "500ms", "1h30m", or numeric seconds "60".
 */
export function parseGroqDurationMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  // Plain numeric Retry-After (seconds)
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? Math.ceil(secs * 1000) : null;
  }

  let totalMs = 0;
  let matched = false;
  const regex = /(\d+(?:\.\d+)?)(ms|h|m|s)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(trimmed)) !== null) {
    matched = true;
    const val = Number(match[1]);
    const unit = match[2];
    if (!Number.isFinite(val)) continue;
    if (unit === 'ms') totalMs += val;
    else if (unit === 's') totalMs += val * 1000;
    else if (unit === 'm') totalMs += val * 60_000;
    else if (unit === 'h') totalMs += val * 3_600_000;
  }

  return matched ? Math.ceil(totalMs) : null;
}

function collectConfiguredKeys(): { label: string; key: string }[] {
  const candidates: { label: string; key: string }[] = [];
  const seen = new Set<string>();

  const pushUnique = (rawVal?: string) => {
    if (!rawVal) return;
    const cleaned = rawVal
      .trim()
      .replace(/^['"]+|['"]+$/g, '')
      .replace(/^bearer\s+/i, '')
      .trim();
    if (!cleaned || cleaned.length < 10) return;
    if (seen.has(cleaned)) return;
    seen.add(cleaned);
    candidates.push({ label: `Groq Key #${candidates.length + 1}`, key: cleaned });
  };

  const pushCommaList = (rawList?: string) => {
    if (!rawList) return;
    // Strip outer quotes if the entire comma-separated env var was wrapped in quotes
    const normalized = rawList.trim().replace(/^['"]+|['"]+$/g, '');
    for (const part of normalized.split(/[,\n;]+/)) {
      pushUnique(part);
    }
  };

  // Primary Vercel & server env variable: comma-separated GROQ_API_KEYS_
  pushCommaList(process.env.GROQ_API_KEYS_);

  // Secondary fallbacks for flexibility
  pushCommaList(process.env.GROQ_API_KEYS);
  pushUnique(process.env.GROQ_API_KEY_1);
  pushUnique(process.env.GROQ_API_KEY_2);
  pushUnique(process.env.GROQ_API_KEY_3);
  pushUnique(process.env.GROQ_API_KEY);

  return candidates;
}

function syncKeySlots(): GroqKeySlot[] {
  const configured = collectConfiguredKeys();
  const nextSignature = configured.map((c) => `${c.label}:${c.key.slice(0, 6)}:${c.key.length}`).join('|');

  if (nextSignature === loadedSignature && keySlots.length === configured.length) {
    return keySlots;
  }

  const prevByKey = new Map<string, GroqKeySlot>();
  for (const slot of keySlots) {
    prevByKey.set(slot.key, slot);
  }

  keySlots = configured.map((item) => {
    const existing = prevByKey.get(item.key);
    if (existing) {
      return { ...existing, label: item.label };
    }
    return {
      label: item.label,
      key: item.key,
      cooldownUntil: 0,
      lastLimitReason: null,
      consecutiveErrors: 0,
      requestsServed: 0,
      lastUsedAt: 0,
    };
  });

  loadedSignature = nextSignature;
  if (keySlots.length > 0) {
    activeCursor = activeCursor % keySlots.length;
  } else {
    activeCursor = 0;
  }

  return keySlots;
}

export function getGroqKeyCount(): number {
  return syncKeySlots().length;
}

export function isGroqConfigured(): boolean {
  return getGroqKeyCount() > 0;
}

export function getGroqModel(): string {
  return process.env.GROQ_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
}

function buildOrderedCandidateIndices(slots: GroqKeySlot[], now: number): number[] {
  const n = slots.length;
  if (n === 0) return [];

  const healthy: number[] = [];
  const cooling: { idx: number; waitMs: number }[] = [];

  for (let offset = 0; offset < n; offset++) {
    const idx = (activeCursor + offset) % n;
    const slot = slots[idx];
    if (slot.cooldownUntil <= now) {
      healthy.push(idx);
    } else {
      cooling.push({ idx, waitMs: slot.cooldownUntil - now });
    }
  }

  if (healthy.length > 0) {
    return healthy;
  }

  // If every key is currently cooling down, try the soonest-expiring slot if it's nearly ready (<= 2.5s)
  cooling.sort((a, b) => a.waitMs - b.waitMs);
  if (cooling[0] && cooling[0].waitMs <= 2500) {
    return [cooling[0].idx];
  }

  return [];
}

function inspectProactiveRateHeaders(
  slot: GroqKeySlot,
  slotIndex: number,
  slotsCount: number,
  headers: Headers
): void {
  const remainingReqRaw = headers.get('x-ratelimit-remaining-requests');
  const resetReqRaw = headers.get('x-ratelimit-reset-requests');
  const remainingTokRaw = headers.get('x-ratelimit-remaining-tokens');
  const resetTokRaw = headers.get('x-ratelimit-reset-tokens');

  const remainingReq = remainingReqRaw !== null ? Number(remainingReqRaw) : NaN;
  const remainingTok = remainingTokRaw !== null ? Number(remainingTokRaw) : NaN;

  const now = Date.now();

  if (Number.isFinite(remainingReq) && remainingReq <= PROACTIVE_MIN_REMAINING_REQUESTS) {
    const resetMs = parseGroqDurationMs(resetReqRaw) ?? 65_000;
    const boundedMs = Math.max(15_000, Math.min(resetMs + 1500, 24 * 60 * 60_000));
    slot.cooldownUntil = Math.max(slot.cooldownUntil, now + boundedMs);
    slot.lastLimitReason = `Proactive RPD/RPM rotation (${remainingReq} requests left)`;
    if (slotsCount > 1) {
      activeCursor = (slotIndex + 1) % slotsCount;
      console.info(
        `[Groq Rotator] ${slot.label} reached low request quota (${remainingReq} left); rotating to next key for ${Math.round(boundedMs / 1000)}s.`
      );
    }
    return;
  }

  if (Number.isFinite(remainingTok) && remainingTok <= PROACTIVE_MIN_REMAINING_TOKENS) {
    const resetMs = parseGroqDurationMs(resetTokRaw) ?? 30_000;
    const boundedMs = Math.max(10_000, Math.min(resetMs + 1500, 60 * 60_000));
    slot.cooldownUntil = Math.max(slot.cooldownUntil, now + boundedMs);
    slot.lastLimitReason = `Proactive TPM rotation (${remainingTok} tokens left)`;
    if (slotsCount > 1) {
      activeCursor = (slotIndex + 1) % slotsCount;
      console.info(
        `[Groq Rotator] ${slot.label} reached low token quota (${remainingTok} left); rotating to next key for ${Math.round(boundedMs / 1000)}s.`
      );
    }
  }
}

function computeRateLimitCooldownMs(headers: Headers, errorBodyText: string): {
  cooldownMs: number;
  reason: string;
} {
  const retryAfterMs = parseGroqDurationMs(headers.get('retry-after'));
  const resetReqMs = parseGroqDurationMs(headers.get('x-ratelimit-reset-requests'));
  const resetTokMs = parseGroqDurationMs(headers.get('x-ratelimit-reset-tokens'));

  const lower = errorBodyText.toLowerCase();
  const isDailyLimit =
    lower.includes('requests per day') ||
    lower.includes('tokens per day') ||
    lower.includes('rpd') ||
    lower.includes('tpd');

  // Also check if Groq mentions "try again in XmYs" inside the JSON error message
  const inlineWaitMatch = lower.match(/try again in\s+([0-9.hms]+)/);
  const inlineWaitMs = inlineWaitMatch ? parseGroqDurationMs(inlineWaitMatch[1]) : null;

  if (isDailyLimit) {
    const detected = Math.max(retryAfterMs ?? 0, resetReqMs ?? 0, inlineWaitMs ?? 0);
    // Daily limit: respect Groq's exact reset window, defaulting to 15 minutes if header omitted
    const cooldownMs = Math.max(detected > 0 ? detected + 2000 : 15 * 60_000, 60_000);
    return {
      cooldownMs: Math.min(cooldownMs, 24 * 60 * 60_000),
      reason: 'RPD/TPD daily limit reached',
    };
  }

  const detectedMinuteWait = Math.max(
    retryAfterMs ?? 0,
    resetTokMs ?? 0,
    inlineWaitMs ?? 0
  );
  const cooldownMs = Math.max(detectedMinuteWait > 0 ? detectedMinuteWait + 1500 : 65_000, 10_000);
  return {
    cooldownMs: Math.min(cooldownMs, 15 * 60_000),
    reason: 'RPM/TPM minute limit reached',
  };
}

async function callSingleGroqSlot(
  slot: GroqKeySlot,
  model: string,
  options: GroqCompletionOptions,
  useJsonFormat: boolean
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const payload: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: options.systemPrompt },
      ...options.messages.map((m) => ({ role: m.role, content: m.content })),
    ],
    temperature: options.temperature ?? (options.jsonMode ? 0.2 : 0.45),
    max_tokens: options.maxTokens ?? (options.jsonMode ? 900 : 800),
  };

  if (useJsonFormat) {
    payload.response_format = { type: 'json_object' };
  }

  try {
    return await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${slot.key}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executes a Groq chat completion with automatic 3-key RPM/RPD/TPM rotation & instant failover.
 */
export async function groqChatCompletion(options: GroqCompletionOptions): Promise<string> {
  const slots = syncKeySlots();
  if (slots.length === 0) {
    throw new GroqRotatorError(
      'NO_KEYS',
      'No Groq API keys configured. Set comma-separated GROQ_API_KEYS_ in your environment variables.'
    );
  }

  const now = Date.now();
  const candidateIndices = buildOrderedCandidateIndices(slots, now);
  if (candidateIndices.length === 0) {
    throw new GroqRotatorError(
      'RATE_LIMITED',
      'All configured Groq API keys are currently cooling down after reaching their RPM/RPD limits.',
      429
    );
  }

  const primaryModel = getGroqModel();
  let sawRateLimit = false;
  let sawAuthError = false;
  let lastErrorMessage = 'Groq request failed.';

  for (const idx of candidateIndices) {
    const slot = slots[idx];

    // If this was a nearly-ready slot, wait out the brief remaining cooldown
    const remainingWait = slot.cooldownUntil - Date.now();
    if (remainingWait > 0 && remainingWait <= 2500) {
      await new Promise((r) => setTimeout(r, remainingWait + 50));
    }

    const modelsToTry =
      primaryModel === DEFAULT_FALLBACK_MODEL
        ? [primaryModel]
        : [primaryModel, DEFAULT_FALLBACK_MODEL];

    for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
      const model = modelsToTry[mIdx];
      let useJsonFormat = Boolean(options.jsonMode);

      for (let formatAttempt = 0; formatAttempt < 2; formatAttempt++) {
        try {
          const response = await callSingleGroqSlot(slot, model, options, useJsonFormat);

          if (response.ok) {
            const data = (await response.json().catch(() => null)) as {
              choices?: Array<{ message?: { content?: string } }>;
            } | null;
            const content = data?.choices?.[0]?.message?.content?.trim();

            if (!content) {
              throw new Error('Empty completion content returned by Groq.');
            }

            slot.consecutiveErrors = 0;
            slot.requestsServed += 1;
            slot.lastUsedAt = Date.now();
            slot.lastLimitReason = null;
            activeCursor = idx;

            // Proactive RPM/RPD/TPM check so the NEXT request switches keys seamlessly before hitting 429
            inspectProactiveRateHeaders(slot, idx, slots.length, response.headers);
            return content;
          }

          const errorText = await response.text().catch(() => '');

          // HTTP 429: Rate limit (RPM / RPD / TPM / TPD) -> park this key and rotate immediately!
          if (response.status === 429) {
            sawRateLimit = true;
            const { cooldownMs, reason } = computeRateLimitCooldownMs(response.headers, errorText);
            slot.cooldownUntil = Date.now() + cooldownMs;
            slot.lastLimitReason = reason;
            slot.consecutiveErrors += 1;
            activeCursor = (idx + 1) % slots.length;
            lastErrorMessage = `${slot.label}: ${reason}`;
            console.warn(
              `[Groq Rotator] ${slot.label} hit 429 (${reason}). Rotating to next key (cooldown ${Math.round(cooldownMs / 1000)}s).`
            );
            break; // Break model loop & try next key slot immediately
          }

          // HTTP 401 / 403: Invalid or revoked API key -> park slot & rotate immediately
          if (response.status === 401 || response.status === 403) {
            sawAuthError = true;
            slot.cooldownUntil = Date.now() + 30 * 60_000;
            slot.lastLimitReason = 'Authentication failed';
            slot.consecutiveErrors += 1;
            activeCursor = (idx + 1) % slots.length;
            lastErrorMessage = `${slot.label} rejected with HTTP ${response.status}.`;
            console.warn(
              `[Groq Rotator] ${slot.label} authentication failed (HTTP ${response.status}). Rotating to next key.`
            );
            break; // Move to next key slot
          }

          // HTTP 400 with json_validate_failed -> retry once without strict json_object mode
          if (
            response.status === 400 &&
            useJsonFormat &&
            formatAttempt === 0 &&
            errorText.toLowerCase().includes('json')
          ) {
            useJsonFormat = false;
            continue;
          }

          // Model unavailable / deprecated -> try fallback model on same key
          if (
            (response.status === 404 || response.status === 400) &&
            mIdx < modelsToTry.length - 1 &&
            (errorText.toLowerCase().includes('model') || errorText.toLowerCase().includes('decommissioned'))
          ) {
            console.warn(
              `[Groq Rotator] Model "${model}" unavailable on ${slot.label}; retrying with "${modelsToTry[mIdx + 1]}".`
            );
            break; // Break format loop, proceed to next model in modelsToTry
          }

          // Transient 5xx -> brief cooldown on this slot and rotate to next key
          if (response.status >= 500) {
            slot.cooldownUntil = Date.now() + 15_000;
            slot.lastLimitReason = `Upstream HTTP ${response.status}`;
            slot.consecutiveErrors += 1;
            activeCursor = (idx + 1) % slots.length;
            lastErrorMessage = `${slot.label} returned HTTP ${response.status}.`;
            console.warn(
              `[Groq Rotator] ${slot.label} transient HTTP ${response.status}. Rotating to next key.`
            );
            break;
          }

          lastErrorMessage = `${slot.label} returned HTTP ${response.status}.`;
          break;
        } catch (err) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          slot.cooldownUntil = Date.now() + 15_000;
          slot.lastLimitReason = isAbort ? 'Request timeout' : 'Network error';
          slot.consecutiveErrors += 1;
          activeCursor = (idx + 1) % slots.length;
          lastErrorMessage = isAbort ? `${slot.label} timed out.` : `${slot.label} network error.`;
          console.warn(`[Groq Rotator] ${lastErrorMessage} Rotating to next key.`);
          break;
        }
      }

      // If this slot was put into cooldown (429 / 401 / 5xx / timeout), move immediately to the next key slot
      if (slot.cooldownUntil > Date.now()) {
        break;
      }
    }
  }

  if (sawRateLimit) {
    throw new GroqRotatorError('RATE_LIMITED', lastErrorMessage, 429);
  }
  if (sawAuthError) {
    throw new GroqRotatorError('AUTH_FAILED', lastErrorMessage, 401);
  }
  throw new GroqRotatorError('UPSTREAM_ERROR', lastErrorMessage, 502);
}
