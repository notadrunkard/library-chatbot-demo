import { GoogleGenAI, type Content } from '@google/genai';
import { getFaqKnowledge } from './knowledge';
import { isDatabaseConnected } from './tools';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface GenerateReplyResult {
  reply: string;
  model: string;
  usedFallback: boolean;
}

const DEFAULT_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const MAX_HISTORY_TURNS = 10;
const MAX_TURN_LENGTH = 1000;

function buildSystemInstruction(faqMarkdown: string): string {
  const dbStatusLine = isDatabaseConnected()
    ? 'A live library database is connected.'
    : 'No live library database or OPAC catalogue is currently connected.';

  return [
    'You are the helpful, friendly AI assistant for a college library.',
    '',
    'STRICT RULES:',
    '1. BREVITY: Keep answers brief, clear, and easy to scan (2-4 short sentences or a compact bullet list). Do not pad or ramble.',
    '2. LANGUAGE & SCRIPT: Reply in English by default. If the user writes in Hinglish (Hindi/Urdu words in Roman/Latin letters), reply naturally in Hinglish using ONLY Latin/Roman script. NEVER use Devanagari or any other non-Latin script under any circumstances, even if the user writes in Devanagari or another script.',
    '3. GROUNDING: Answer library questions strictly using the FAQ KNOWLEDGE BASE below. Do not invent timings, fees, rules, book stock, or contact details.',
    `4. MISSING INFO & DATABASE LIMITATION: ${dbStatusLine} If the user asks about live book availability, searching for a specific book/author, their borrowed books, due dates, personal fines, seat availability, or anything not covered in the FAQ, answer briefly stating that a database is not connected yet and/or that this information is not currently available with the bot, and suggest checking with the library help desk.`,
    '5. OFF-TOPIC QUESTIONS: If asked non-library questions (e.g. coding, homework, general trivia), politely say in one short sentence that you can only help with college library FAQs.',
    '',
    '--- FAQ KNOWLEDGE BASE ---',
    faqMarkdown,
    '--- END FAQ KNOWLEDGE BASE ---',
  ].join('\n');
}

function sanitizeHistory(history: unknown): ChatTurn[] {
  if (!Array.isArray(history)) {
    return [];
  }

  const normalized: ChatTurn[] = [];
  for (const item of history.slice(-MAX_HISTORY_TURNS)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const role =
      record.role === 'model' || record.role === 'assistant'
        ? 'model'
        : record.role === 'user'
          ? 'user'
          : null;
    const rawText = typeof record.text === 'string' ? record.text.trim() : '';
    if (!role || !rawText) continue;

    // Ensure history always starts with a user turn
    if (normalized.length === 0 && role !== 'user') continue;

    const text = rawText.slice(0, MAX_TURN_LENGTH);
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      // Merge consecutive turns of the same role to preserve strict user/model alternation
      prev.text = `${prev.text}\n${text}`.slice(0, MAX_TURN_LENGTH);
    } else {
      normalized.push({ role, text });
    }
  }

  // Drop a trailing user turn because the current user message is appended right after
  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  return normalized;
}

function shouldFallback(err: unknown): boolean {
  if (!err || typeof err !== 'object') return true;
  const e = err as { status?: number; code?: number; message?: string };
  const status = e.status ?? e.code;

  if (typeof status === 'number') {
    // Fallback on rate-limit, server errors, timeout, or unavailable/unrecognized model ID
    if (status === 429 || status === 404 || status === 408 || status >= 500) {
      return true;
    }
    // Do not fallback on invalid API key (401/403) or malformed request (400)
    if (status === 400 || status === 401 || status === 403) {
      return false;
    }
  }

  const msg = (e.message ?? '').toLowerCase();
  if (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('not found') ||
    msg.includes('503') ||
    msg.includes('500')
  ) {
    return true;
  }

  return false;
}

async function callModel(
  ai: GoogleGenAI,
  model: string,
  systemInstruction: string,
  contents: Content[],
): Promise<string> {
  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.3,
      maxOutputTokens: 450,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error(`Empty response received from model ${model}`);
  }
  return text;
}

export async function generateLibraryReply(
  message: string,
  rawHistory?: unknown,
): Promise<GenerateReplyResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const primaryModel = process.env.PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
  const fallbackModel = process.env.FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL;

  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = buildSystemInstruction(getFaqKnowledge());

  const history = sanitizeHistory(rawHistory);
  const contents: Content[] = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  try {
    const reply = await callModel(ai, primaryModel, systemInstruction, contents);
    return { reply, model: primaryModel, usedFallback: false };
  } catch (primaryError) {
    if (!fallbackModel || fallbackModel === primaryModel || !shouldFallback(primaryError)) {
      throw primaryError;
    }

    console.warn(
      `[library-chatbot] Primary model "${primaryModel}" failed; falling back to "${fallbackModel}".`,
      primaryError instanceof Error ? primaryError.message : primaryError,
    );

    const reply = await callModel(ai, fallbackModel, systemInstruction, contents);
    return { reply, model: fallbackModel, usedFallback: true };
  }
}
