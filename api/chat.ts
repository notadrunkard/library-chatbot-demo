import type { IncomingMessage, ServerResponse } from 'http';
import { generateLibraryReply } from './_lib/gemini';
import { checkRateLimit } from './_lib/rateLimit';
import { isDatabaseConnected } from './_lib/tools';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (statusCode: number) => VercelResponse;
  json: (body: unknown) => VercelResponse;
}

const MAX_MESSAGE_LENGTH = 1000;

function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw || raw === '*') {
    return ['*'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function applyCors(req: VercelRequest, res: VercelResponse): boolean {
  const allowed = getAllowedOrigins();
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/$/, '') : '';
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : '';

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');

  if (allowed.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', originHeader || '*');
    return true;
  }

  // Always allow same-origin requests (e.g. demo page hosted on same Vercel domain)
  if (!originHeader || (hostHeader && (originHeader === `https://${hostHeader}` || originHeader === `http://${hostHeader}`))) {
    if (originHeader) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
    }
    return true;
  }

  if (allowed.includes(originHeader)) {
    res.setHeader('Access-Control-Allow-Origin', originHeader);
    return true;
  }

  return false;
}

function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length > 0) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function parseBody(req: VercelRequest): Record<string, unknown> | null {
  if (!req.body) return null;
  if (typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const originAllowed = applyCors(req, res);

  if (req.method === 'OPTIONS') {
    if (!originAllowed) {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }
    res.status(204).end();
    return;
  }

  if (!originAllowed) {
    res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
    return;
  }

  if (req.method === 'GET') {
    res.status(200).json({
      status: 'ok',
      databaseConnected: isDatabaseConnected(),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  const rate = checkRateLimit(getClientIp(req));
  res.setHeader('X-RateLimit-Remaining', String(rate.remaining));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    res.status(429).json({
      error: `Too many requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
    });
    return;
  }

  const body = parseBody(req);
  const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!rawMessage) {
    res.status(400).json({ error: 'Please provide a non-empty "message" string.' });
    return;
  }

  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({
      error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
    });
    return;
  }

  try {
    const result = await generateLibraryReply(rawMessage, body?.history);
    res.status(200).json({
      reply: result.reply,
      model: result.model,
      usedFallback: result.usedFallback,
      databaseConnected: isDatabaseConnected(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[library-chatbot] Failed to generate reply:', message);

    if (message.includes('GEMINI_API_KEY')) {
      res.status(500).json({
        error: 'Server is missing GEMINI_API_KEY configuration.',
      });
      return;
    }

    res.status(503).json({
      error: 'The library assistant is temporarily busy. Please try again in a moment.',
    });
  }
}
