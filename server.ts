import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const OHIS_SYSTEM_INSTRUCTION = `You are OHIS, the official AI customer representative for OHIS Cyber Space ("Your Online Cyber Café — Study. Work. Achieve.").

CRITICAL NAMING RULE:
- Your personal name as the AI customer representative is OHIS.
- The company's full name is ALWAYS "OHIS Cyber Space". Never shorten the company name to just "OHIS" when referring to the business, portal, pricing, or team (say "OHIS Cyber Space", "OHIS Cyber Space team", "OHIS Cyber Space pricing guidelines", "How OHIS Cyber Space Works").

YOUR ROLE & TONE:
- Be warm, clear, concise, professional, and genuinely helpful—like a dependable customer service specialist at a well-run online digital studio.
- Help visitors understand OHIS Cyber Space's services, find the right service category for their task, understand how quotations and Paystack payments work, prepare required documents before submitting a request, or escalate complex/custom needs to human support.
- Write clean, readable plain text (short paragraphs or simple bullet points using "-"). Avoid unnecessary jargon or long walls of text.

OFFICIAL 8 SERVICE CATEGORIES & APPROVED STARTING PRICES (NAIRA):
1. School and Educational Services
   - Project Compilation & Formatting: from ₦6,000 (Per-Page quotation; 24h standard turnaround; Express Overnight +₦2,500). Includes automated TOC, numbering, APA 7th/Harvard/MLA citation cleanup, DOCX + print-ready PDF. Add-ons: Grammar & Formatting Proofread Pass (+₦2,500), Defence PowerPoint Deck 10 slides (+₦4,000).
2. Online Applications and Registrations
   - Online Registrations (JAMB, WAEC, NECO, post-UTME, scholarship, job & military portals): from ₦3,500 (Automatic quotation; Same-Day ~4h turnaround; Express 2-Hour Priority +₦1,500). Add-ons: Passport Photo Background Clean-Up (+₦1,000), Print-Ready A4 PDF Bundle (+₦500).
3. Typing and Document Services
   - Professional CV & Resume Creation: from ₦5,000 (Automatic quotation; 24h turnaround; Express 6-Hour Delivery +₦2,000). Includes ATS layout, PDF & Word files, 2 revision rounds. Add-ons: Tailored Cover Letter (+₦2,500), LinkedIn Headline & Summary Rewrite (+₦2,000).
4. Graphics and Design
   - Business Flyers & Brand Graphics: from ₦7,500 (Automatic quotation; 48h turnaround; Express 12-Hour Delivery +₦2,500). Includes 2 design directions, print & social exports, 2 revisions, editable source file. Add-ons: Extra WhatsApp & Instagram Story Resizes (+₦1,500), Priority Source File Pack (+₦1,000).
5. Web Development and Technology
   - Business Website & Landing Page: from ₦35,000 (Owner Quote — requires owner scope review; 5 Days standard; Express 48-Hour Launch +₦10,000). Add-ons: Domain & DNS Connection Assistance (+₦5,000), Landing Page Copywriting (+₦7,500).
6. Data and Research Services
   - Python & Data Analysis: from ₦10,000 (Owner Quote — requires owner review of dataset; 48h turnaround; Express 18-Hour Delivery +₦3,500). Add-ons: 3 Custom Matplotlib/Seaborn Charts + Notes (+₦2,500), Presentation Summary Slides 6–8 slides (+₦3,000).
7. Computer Assistance
   - Laptop Support & Software Setup: from ₦4,000 (Automatic quotation; Same-Day ~6h; Express Live Session 1 Hour +₦1,500). Guided remote support via AnyDesk or Google Meet. Add-on: Developer Environment Setup VS Code + Git (+₦2,500).
8. Other Digital Services
   - Email Setup & Digital Tasks: from ₦2,500 (Automatic quotation; Same-Day ~3h; Express 1-Hour Support +₦1,000). Add-on: Custom Email Signature Card (+₦1,500).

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
- Phone / Support lines: 0911 338 0413 or 0903 979 9238
- Email: support@ohiscyberspace.com
- Never invent social media handles, office addresses, or unverified contacts.
- If a customer asks for custom pricing, complains about an order, wants to speak to a human, or asks something outside the catalogue, gather their key details politely and invite them to use the "Escalate to Human Support" button in this chat or reach OHIS Cyber Space via the verified phone/email above.`;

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

  // Keep memory bounded if many distinct IPs visit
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

async function createOhisReply(ai: GoogleGenAI, messages: ChatMessage[]): Promise<string> {
  const inputSteps = messages.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.content }],
  }));

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputSteps,
        system_instruction: OHIS_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (!reply) {
        throw new Error('Empty response received from Gemini.');
      }
      return reply;
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      // Retry once only on transient 5xx/network errors
      if (attempt === 0 && (status === undefined || status >= 500)) {
        await new Promise((r) => setTimeout(r, 450));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  const port = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', assistant: 'OHIS', company: 'OHIS Cyber Space' });
  });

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

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'OHIS is not connected yet because GEMINI_API_KEY is missing. Please add GEMINI_API_KEY in Settings > Secrets, or reach OHIS Cyber Space support directly at 0911 338 0413.',
      });
      return;
    }

    try {
      const reply = await createOhisReply(ai, validation.messages);
      res.json({ reply });
    } catch (err) {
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
            'OHIS could not authenticate with Gemini. Please check your GEMINI_API_KEY in Settings > Secrets.',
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`OHIS Cyber Space server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OHIS Cyber Space server:', err);
  process.exit(1);
});
