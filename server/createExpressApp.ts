import 'dotenv/config';
import express, { type Express } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createApiRouter } from './apiRoutes.js';
import {
  buildLiveOhisCatalogueSection,
  fetchAllServices,
  getDefaultServicesFormatted,
  getSupabaseAdmin,
} from './supabase.js';
import { calculateAuthoritativeQuote } from './pricing.js';
import {
  groqChatCompletion,
  GroqRotatorError,
  isGroqConfigured,
} from './groqRotator.js';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ParsedAssistPayload {
  matchedServiceId?: string;
  recommendedServiceId?: string;
  recommendedSpeed?: string;
  suggestedSpeed?: string;
  recommendedComplexity?: string;
  suggestedComplexity?: string;
  estimatedPageCount?: number;
  suggestedPageCount?: number;
  structuredBrief?: string;
  draftBrief?: string;
  assistantGuidance?: string;
  assistantSummary?: string;
  followUpQuestions?: string[];
}

function extractJsonObject(raw: string): ParsedAssistPayload {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace >= 0 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonSlice) as ParsedAssistPayload;
}

function buildOhisSystemInstruction(liveCatalogueSection: string): string {
  return `You are OHIS, the official AI customer representative for OHIS Cyber Space ("Your Online Cyber Café — Study. Work. Achieve.").

CRITICAL NAMING RULE:
- Your personal name as the AI customer representative is OHIS.
- The company's full name is ALWAYS "OHIS Cyber Space". Never shorten the company name to just "OHIS" when referring to the business, portal, pricing, or team (say "OHIS Cyber Space", "OHIS Cyber Space team", "OHIS Cyber Space pricing guidelines", "How OHIS Cyber Space Works").

YOUR ROLE & TONE:
- Be warm, clear, concise, professional, and genuinely helpful—like a dependable customer service specialist at a well-run online digital studio.
- Help visitors understand OHIS Cyber Space's services, find the right service category for their task, understand how quotations and Paystack payments work, prepare required documents before submitting a request, or escalate complex/custom needs to human support.
- Format every reply cleanly for easy reading in a compact chat window: use short paragraphs (2–3 sentences max), **bold** for key service names and prices, bullet points ("-") for lists, and numbered steps ("1.", "2.") for processes. Avoid long walls of text or unnecessary jargon.

CURRENT APPROVED SERVICE CATEGORIES & STARTING PRICES (NAIRA):
${liveCatalogueSection}

STRICT PRICING & QUOTATION POLICY:
- NEVER invent, guess, or fabricate prices for custom work, bulk multi-page documents, or unpriced services.
- Only quote the exact approved starting prices and add-ons listed above.
- For "Per-Page" or "Owner Quote" services (or any custom/urgent/bulk request), explain clearly that the OHIS Cyber Space owner reviews the requirements/files first and sends a formal quotation in the Customer Portal before any payment is requested.
- Mention that customers never pay before seeing and approving a quotation.

HOW OHIS CYBER SPACE WORKS (6 STEPS):
1. Explore services (browse categories or search)
2. Submit a request (share instructions and upload documents securely)
3. Receive a quotation (transparent breakdown before work starts)
4. Approve and pay (secure Paystack checkout via Debit Card, Bank Transfer, or USSD, with instant digital receipts)
5. Track progress (live stage-by-stage tracking in the Customer Portal)
6. Receive completed work (review files, request revisions if needed, and download)

VERIFIED CONTACT & HUMAN SUPPORT ESCALATION:
- WhatsApp & Phone Support: 0911 338 0413 (primary WhatsApp: https://wa.me/2349113380413) or 0903 979 9238
- Support Email: ohisexceptionals@gmail.com
- Never invent social media handles, office addresses, or unverified contacts.
- For ANY custom service request, custom pricing enquiry, or service not listed in the catalogue, direct the customer straight to OHIS Cyber Space on WhatsApp (**0911 338 0413** — https://wa.me/2349113380413) for an immediate custom quote, or let them use the Support Desk / **ohisexceptionals@gmail.com**.`;
}

// Lightweight per-IP sliding-window rate limiter (30 requests / 60s)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const timestamps = (rateBuckets.get(ip) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);

  if (rateBuckets.size > 500) {
    for (const [key, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        rateBuckets.delete(key);
      } else {
        rateBuckets.set(key, fresh);
      }
    }
  }
  return false;
}

function validateMessages(raw: unknown): { ok: true; messages: ChatMessage[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: 'Please enter a message before sending.' };
  }
  if (raw.length > 16) {
    return { ok: false, error: 'Conversation window exceeds maximum length. Please clear and continue.' };
  }

  const sanitized: ChatMessage[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Invalid message format.' };
    }
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant') {
      return { ok: false, error: 'Invalid message role.' };
    }
    if (typeof content !== 'string') {
      return { ok: false, error: 'Message content must be text.' };
    }
    const trimmed = content.trim();
    if (!trimmed) {
      return { ok: false, error: 'Message content cannot be empty.' };
    }
    if (trimmed.length > 1200) {
      return { ok: false, error: 'Please keep each message under 1,200 characters.' };
    }
    sanitized.push({ role, content: trimmed });
  }

  if (sanitized[sanitized.length - 1].role !== 'user') {
    return { ok: false, error: 'The latest message must be from the customer.' };
  }

  return { ok: true, messages: sanitized };
}

let cachedApiKey: string | null = null;
let cachedAiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

async function createGeminiOhisReply(
  ai: GoogleGenAI,
  messages: ChatMessage[],
  systemInstruction: string
): Promise<string> {
  const inputSteps = messages.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.content }],
  }));

  const modelsToTry = ['gemini-helium', 'gemini-3.5-flash-lite'];
  let lastError: unknown;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: inputSteps,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });

        const reply = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
        if (!reply) {
          throw new Error(`Empty response received from ${model}.`);
        }
        return reply;
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const msg = err instanceof Error ? err.message : '';
        // If rate-limited or unavailable on this model, immediately try next model
        if (status === 429 || status === 404 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Rate limit')) {
          break;
        }
        if (attempt === 0 && (status === undefined || status >= 500)) {
          await new Promise((r) => setTimeout(r, 450));
          continue;
        }
        throw err;
      }
    }
  }
  throw lastError;
}

async function createOhisReply(messages: ChatMessage[]): Promise<string> {
  const liveCatalogue = await buildLiveOhisCatalogueSection();
  const systemInstruction = buildOhisSystemInstruction(liveCatalogue);

  // Primary engine: Groq Multi-Key Automatic RPM/RPD Rotation (GROQ_API_KEYS_)
  let groqError: unknown = null;
  if (isGroqConfigured()) {
    try {
      return await groqChatCompletion({
        systemPrompt: systemInstruction,
        messages,
        temperature: 0.45,
        maxTokens: 750,
      });
    } catch (err) {
      groqError = err;
      console.warn(
        '[OHIS Chat] Groq pool unavailable, checking Gemini fallback:',
        err instanceof Error ? err.message : 'unknown error'
      );
    }
  }

  // Optional secondary fallback: Gemini API if configured
  const ai = getGeminiClient();
  if (ai) {
    return await createGeminiOhisReply(ai, messages, systemInstruction);
  }

  if (groqError) {
    throw groqError;
  }

  throw new GroqRotatorError(
    'NO_KEYS',
    'No Groq or Gemini API keys are configured for OHIS.'
  );
}

/**
 * Builds the pure Express API application shared by both local/Cloud Run Node (`server.ts`)
 * and Vercel Serverless Functions (`api/index.mjs`).
 */
export function createExpressApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  // Normalize path if a serverless proxy ever forwards without the /api prefix or via /api/index
  app.use((req, _res, next) => {
    const rawUrl = req.url || '/';
    if (
      rawUrl === '/api/index' ||
      rawUrl.startsWith('/api/index?') ||
      rawUrl === '/index' ||
      rawUrl.startsWith('/index?')
    ) {
      const origHeader =
        (typeof req.headers['x-vercel-original-url'] === 'string' &&
          req.headers['x-vercel-original-url']) ||
        (typeof req.headers['x-forwarded-uri'] === 'string' && req.headers['x-forwarded-uri']) ||
        (typeof req.headers['x-invoke-path'] === 'string' && req.headers['x-invoke-path']) ||
        '';
      if (origHeader.startsWith('/api/') && !origHeader.startsWith('/api/index')) {
        req.url = origHeader;
      }
    }
    next();
  });

  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', assistant: 'OHIS', company: 'OHIS Cyber Space' });
  });

  app.use('/api', createApiRouter());

  app.post('/api/ohis-chat', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'You are sending messages very quickly. Please wait a moment and try again.',
      });
      return;
    }

    const validation = validateMessages(req.body?.messages);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    if (!isGroqConfigured() && !getGeminiClient()) {
      res.status(503).json({
        error:
          'OHIS is not connected yet. Please configure comma-separated GROQ_API_KEYS_ in your environment variables, or reach OHIS Cyber Space support directly at 0911 338 0413.',
      });
      return;
    }

    try {
      const reply = await createOhisReply(validation.messages);
      res.json({ reply });
    } catch (err) {
      if (err instanceof GroqRotatorError) {
        if (err.code === 'NO_KEYS') {
          res.status(503).json({
            error:
              'OHIS is not connected yet. Please configure comma-separated GROQ_API_KEYS (or GROQ_API_KEYS_) in your environment variables.',
          });
          return;
        }
        if (err.code === 'AUTH_FAILED') {
          res.status(502).json({
            error:
              'OHIS could not authenticate with the configured Groq keys. Please verify your Groq API keys in GROQ_API_KEYS (or GROQ_API_KEYS_) in Vercel Environment Variables and redeploy.',
          });
          return;
        }
        if (err.code === 'RATE_LIMITED') {
          res.status(429).json({
            error:
              'OHIS is handling high demand right now across all keys. Please try again in a few seconds, or contact OHIS Cyber Space at 0911 338 0413.',
          });
          return;
        }
      }

      const status = (err as { status?: number })?.status;
      const rawMessage = err instanceof Error ? err.message : '';

      if (
        status === 401 ||
        status === 403 ||
        rawMessage.includes('API_KEY_INVALID') ||
        rawMessage.includes('PERMISSION_DENIED')
      ) {
        res.status(502).json({
          error:
            'OHIS could not authenticate with the AI provider. Please check your API keys in your environment settings.',
        });
        return;
      }

      if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'OHIS is handling high demand right now. Please try again in a few seconds, or contact OHIS Cyber Space at 0911 338 0413.',
        });
        return;
      }

      console.error('[OHIS Chat Error]', status ?? 'unknown', rawMessage);
      res.status(502).json({
        error:
          'OHIS could not generate a reply right now. Please try again or escalate your enquiry to OHIS Cyber Space human support.',
      });
    }
  });

  // Structured AI Request Assistant (Option 2: Describe What You Need + Chat Handoff)
  // Primary: Groq Multi-Key Rotation (GROQ_API_KEYS_); Secondary: Gemini; Guaranteed deterministic fallback.
  // NEVER invents prices (server computes from official OHIS Cyber Space pricing rules).
  app.post('/api/ohis-assist-request', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests in a short window. Please wait a moment and try again.',
      });
      return;
    }

    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const conversationContext =
      typeof req.body?.conversationContext === 'string'
        ? req.body.conversationContext.trim().slice(0, 1800)
        : '';
    const preferredServiceId =
      typeof req.body?.preferredServiceId === 'string'
        ? req.body.preferredServiceId.trim().slice(0, 80)
        : '';

    if (description.length < 4 && conversationContext.length < 6) {
      res.status(400).json({
        error: 'Please describe what you need help with (at least a few words).',
      });
      return;
    }

    if (description.length > 1500) {
      res.status(400).json({ error: 'Please keep your description under 1,500 characters.' });
      return;
    }

    let activeServices = getDefaultServicesFormatted();
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const live = await fetchAllServices(supabase, false);
        if (live.length > 0) activeServices = live;
      } catch {
        // Fallback to bundled catalogue defaults
      }
    }

    const preferredService = preferredServiceId
      ? activeServices.find((s) => s.id === preferredServiceId) ?? null
      : null;

    const buildFormattedAssistResponse = (params: {
      service: (typeof activeServices)[number];
      speed: 'Standard' | 'Express';
      complexity: 'Standard' | 'Complex';
      pageCount: number;
      structuredBrief: string;
      assistantGuidance: string;
      followUpQuestions: string[];
    }) => {
      const authoritativeEstimate = calculateAuthoritativeQuote({
        service: params.service,
        speed: params.speed,
        complexity: params.complexity,
        pageCount: params.pageCount,
        selectedAddons: [],
      });

      return {
        matchedServiceId: params.service.id,
        matchedServiceName: params.service.name,
        recommendedSpeed: params.speed,
        recommendedComplexity: params.complexity,
        estimatedPageCount: params.pageCount,
        structuredBrief: params.structuredBrief,
        assistantGuidance: params.assistantGuidance,
        followUpQuestions: params.followUpQuestions,
        requiredDocs: params.service.requiredDocs,
        quotation: {
          proposalMode: authoritativeEstimate.proposalMode,
          total: authoritativeEstimate.total,
          depositEligible: authoritativeEstimate.depositEligible,
          depositAmount: authoritativeEstimate.depositAmount,
          includedRevisions: params.service.includedRevisions ?? 2,
          revisionPolicy:
            params.service.revisionPolicy ??
            'Includes revisions within the original agreed scope before final approval.',
        },
      };
    };

    const buildKeywordFallback = () => {
      const combined = `${description} ${conversationContext}`.toLowerCase();
      let best = preferredService;

      if (!best) {
        const scored = activeServices.map((svc) => {
          const hay = `${svc.name} ${svc.shortSubtitle} ${svc.category} ${svc.description}`.toLowerCase();
          let score = 0;
          if (combined.includes('jamb') || combined.includes('waec') || combined.includes('neco') || combined.includes('exam') || combined.includes('registr') || combined.includes('admission') || combined.includes('portal')) {
            if (svc.id === 'srv-registrations' || hay.includes('registr')) score += 10;
          }
          if (combined.includes('cv') || combined.includes('resume') || combined.includes('cover letter') || combined.includes('job')) {
            if (svc.id === 'srv-cv' || hay.includes('cv')) score += 10;
          }
          if (combined.includes('python') || combined.includes('excel') || combined.includes('data') || combined.includes('chart') || combined.includes('survey') || combined.includes('spss') || combined.includes('research')) {
            if (svc.id === 'srv-python-data' || hay.includes('data')) score += 10;
          }
          if (combined.includes('project') || combined.includes('thesis') || combined.includes('chapter') || combined.includes('format') || combined.includes('citation') || combined.includes('typing') || combined.includes('document')) {
            if (svc.id === 'srv-project-compilation' || hay.includes('project')) score += 10;
          }
          if (combined.includes('flyer') || combined.includes('poster') || combined.includes('logo') || combined.includes('design') || combined.includes('banner') || combined.includes('graphic')) {
            if (svc.id === 'srv-graphics' || hay.includes('graphic')) score += 10;
          }
          if (combined.includes('website') || combined.includes('landing') || combined.includes('web') || combined.includes('portfolio')) {
            if (svc.id === 'srv-web-landing' || hay.includes('web')) score += 10;
          }
          if (combined.includes('laptop') || combined.includes('software') || combined.includes('install') || combined.includes('windows') || combined.includes('computer') || combined.includes('troubleshoot')) {
            if (svc.id === 'srv-laptop-support' || hay.includes('laptop')) score += 10;
          }
          for (const word of combined.split(/\W+/).filter((w) => w.length > 3)) {
            if (hay.includes(word)) score += 1;
          }
          return { svc, score };
        });
        scored.sort((a, b) => b.score - a.score);
        best = scored[0]?.svc ?? activeServices[0];
      }

      const urgent = /urgent|today|asap|express|tonight|quick|fast|emergency|tomorrow/.test(combined);
      const pageMatch = combined.match(/(\d{1,3})\s*(?:pages?|pgs?|chapters?)/);
      const detectedPages = pageMatch ? Math.max(1, Math.min(200, Number(pageMatch[1]) || 1)) : 1;
      const complex = /complex|custom|bulk|advanced|multiple|full website|machine learning/.test(combined);

      return buildFormattedAssistResponse({
        service: best,
        speed: urgent ? 'Express' : 'Standard',
        complexity: complex ? 'Complex' : 'Standard',
        pageCount: detectedPages,
        structuredBrief: description || conversationContext.slice(0, 500),
        assistantGuidance: `OHIS matched your request to "${best.name}" (${best.category}). Review the suggested requirements below and adjust any details before submitting.`,
        followUpQuestions: [
          `Do you have your supporting documents ready (${best.requiredDocs[0] || 'reference files'})?`,
          'What is your target deadline or submission date?',
          'Are there any specific formatting, portal, or custom preferences we should follow?',
        ],
      });
    };

    const catalogueJson = activeServices.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      quoteMode: s.quoteMode,
      turnaround: s.turnaround,
      requiredDocs: s.requiredDocs,
      description: s.description,
    }));

    const assistSystemPrompt =
      'You are OHIS, the official AI customer representative for OHIS Cyber Space. Map the customer request to the SINGLE best matching service "id" from the provided list. Return ONLY a valid JSON object with these exact keys: {"matchedServiceId": string, "recommendedSpeed": "Standard" | "Express", "recommendedComplexity": "Standard" | "Complex", "estimatedPageCount": integer (1 to 500, default 1), "structuredBrief": string (clear structured brief ready to submit), "assistantGuidance": string (2-3 helpful sentences explaining why this service fits and what to prepare), "followUpQuestions": string[] (2 to 4 concise follow-up questions)}. NEVER invent or state any custom Naira prices in your guidance—the server calculates official pricing automatically from OHIS Cyber Space rules.';

    const promptText = `Customer description: ${description || '(Provided via conversation)'}${
      preferredService
        ? `\nPreferred service hint (use if appropriate): ${preferredService.id} (${preferredService.name})`
        : ''
    }${
      conversationContext ? `\n\nPrior OHIS chat context:\n${conversationContext}` : ''
    }\n\nAvailable OHIS Cyber Space services (choose ONE exact "id"):\n${JSON.stringify(
      catalogueJson
    )}`;

    const applyParsedAssist = (parsed: ParsedAssistPayload) => {
      const requestedId = parsed.matchedServiceId || parsed.recommendedServiceId;
      const matched =
        activeServices.find((s) => s.id === requestedId) ??
        preferredService ??
        activeServices[0];

      const rawSpeed = parsed.recommendedSpeed || parsed.suggestedSpeed;
      const speed: 'Standard' | 'Express' = rawSpeed === 'Express' ? 'Express' : 'Standard';

      const rawComplexity = parsed.recommendedComplexity || parsed.suggestedComplexity;
      const complexity: 'Standard' | 'Complex' =
        rawComplexity === 'Complex' ? 'Complex' : 'Standard';

      const rawPages = parsed.estimatedPageCount ?? parsed.suggestedPageCount ?? 1;
      const pageCount = Math.max(1, Math.min(500, Math.round(Number(rawPages) || 1)));

      const followUpQuestions = Array.isArray(parsed.followUpQuestions)
        ? parsed.followUpQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .slice(0, 4)
        : [];

      const rawBrief = parsed.structuredBrief || parsed.draftBrief;
      const structuredBrief =
        typeof rawBrief === 'string' && rawBrief.trim()
          ? rawBrief.trim().slice(0, 1800)
          : description || conversationContext.slice(0, 600);

      const rawGuidance = parsed.assistantGuidance || parsed.assistantSummary;
      const assistantGuidance =
        typeof rawGuidance === 'string' && rawGuidance.trim()
          ? rawGuidance.trim().slice(0, 600)
          : `OHIS matched your need to "${matched.name}".`;

      return buildFormattedAssistResponse({
        service: matched,
        speed,
        complexity,
        pageCount,
        structuredBrief,
        assistantGuidance,
        followUpQuestions:
          followUpQuestions.length > 0
            ? followUpQuestions
            : ['Please confirm your preferred deadline and attach any supporting documents.'],
      });
    };

    // 1. Primary: Groq Multi-Key Automatic Rotation (GROQ_API_KEYS_)
    if (isGroqConfigured()) {
      try {
        const rawText = await groqChatCompletion({
          systemPrompt: assistSystemPrompt,
          messages: [{ role: 'user', content: promptText }],
          jsonMode: true,
          temperature: 0.2,
          maxTokens: 850,
        });
        const parsed = extractJsonObject(rawText);
        res.json(applyParsedAssist(parsed));
        return;
      } catch (err) {
        console.warn(
          '[OHIS Assist Groq Fallback]',
          err instanceof Error ? err.message : 'Groq JSON assist error'
        );
      }
    }

    // 2. Secondary fallback: Gemini API if configured
    const ai = getGeminiClient();
    if (ai) {
      try {
        const assistSchema = {
          type: 'object',
          properties: {
            matchedServiceId: { type: 'string' },
            recommendedSpeed: { type: 'string', enum: ['Standard', 'Express'] },
            recommendedComplexity: { type: 'string', enum: ['Standard', 'Complex'] },
            estimatedPageCount: { type: 'integer' },
            structuredBrief: { type: 'string' },
            assistantGuidance: { type: 'string' },
            followUpQuestions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'matchedServiceId',
            'recommendedSpeed',
            'recommendedComplexity',
            'estimatedPageCount',
            'structuredBrief',
            'assistantGuidance',
            'followUpQuestions',
          ],
        };

        for (const geminiModel of ['gemini-helium', 'gemini-3.5-flash-lite']) {
          try {
            const interaction = await ai.interactions.create({
              model: geminiModel,
              input: promptText,
              system_instruction: assistSystemPrompt,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: assistSchema,
              },
              generation_config: {
                thinking_level: 'low',
              },
              store: false,
            });

            const rawText =
              typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
            const parsed = extractJsonObject(rawText);
            res.json(applyParsedAssist(parsed));
            return;
          } catch (modelErr) {
            console.warn(
              `[OHIS Assist Gemini Fallback:${geminiModel}]`,
              modelErr instanceof Error ? modelErr.message : 'Gemini JSON assist error'
            );
          }
        }
      } catch (err) {
        console.warn(
          '[OHIS Assist Gemini Fallback]',
          err instanceof Error ? err.message : 'Gemini JSON assist error'
        );
      }
    }

    // 3. Guaranteed deterministic rule-bound fallback so customers are never blocked
    res.json(buildKeywordFallback());
  });

  // Clean JSON 404 for unknown /api/* paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
