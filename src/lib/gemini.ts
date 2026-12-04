import { NextResponse } from 'next/server';

/**
 * Server-only helpers for the routes that ask Google's Gemini API to write something: the
 * lesson finder (src/app/api/lesson-chat/route.ts) and "Test your style" on quiz results
 * (src/app/api/style-test/route.ts).
 *
 * The key lives only on the server (GEMINI_API_KEY, never NEXT_PUBLIC_). Nothing sent here is
 * saved, and the text people type is never logged: only status codes, finish reasons and token
 * counts.
 */

/**
 * Flash-Lite answers in a second or two; the full Flash models were taking 40 seconds or more
 * (or were overloaded) when this was set up in December 2026. Override with GEMINI_MODEL.
 */
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
/** Tried in turn when the main model is overloaded or missing. */
const FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite'];
const ATTEMPT_TIMEOUT_MS = 12_000;
const TOTAL_BUDGET_MS = 25_000;
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function bad(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export function clip(text: string, max: number): string {
  const t = text.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Only this site's own pages may use these routes (browsers always send Origin on a POST). */
export function fromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function visitorAddress(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/**
 * A light brake on runaway use, per visitor address. It's per server instance, so it's not a
 * hard limit; the real cap is the quota set on the key in Google AI Studio.
 */
export function rateLimiter(limit: number, windowMs: number) {
  const recent = new Map<string, number[]>();
  return function limited(ip: string): boolean {
    const now = Date.now();
    const times = (recent.get(ip) ?? []).filter((t) => now - t < windowMs);
    times.push(now);
    recent.set(ip, times);
    if (recent.size > 5000) recent.clear();
    return times.length > limit;
  };
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: Record<string, unknown>;
}

export type GenerateResult<T> =
  /** The reply passed `parse`. */
  | { kind: 'ok'; value: T }
  /** Google's own safety filters stopped the reply: treat it like a serious message. */
  | { kind: 'blocked' }
  /** Gemini couldn't be reached; `busy` when it was overloaded or rate limited. */
  | { kind: 'unreachable'; busy: boolean }
  /** Two replies in a row were broken or missing what `parse` needs. */
  | { kind: 'unusable' };

/**
 * Asks Gemini for a JSON reply and checks it with `parse` (which returns null for anything
 * unusable). Small models occasionally send a broken reply, so it tries once more before giving
 * up. `tag` labels the server logs.
 */
export async function generateJson<T>(options: {
  apiKey: string;
  tag: string;
  body: Record<string, unknown>;
  parse: (raw: Record<string, unknown>) => T | null;
}): Promise<GenerateResult<T>> {
  const { apiKey, tag, parse } = options;
  const payload = JSON.stringify(options.body);
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await callGemini(apiKey, payload, deadline, tag);
    if ('busy' in result) return { kind: 'unreachable', busy: result.busy };
    const { data } = result;

    const candidate = data.candidates?.[0];
    if (data.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') return { kind: 'blocked' };

    const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    let value: T | null = null;
    try {
      const raw = JSON.parse(text) as unknown;
      if (raw && typeof raw === 'object') value = parse(raw as Record<string, unknown>);
    } catch {
      value = null;
    }
    if (value) return { kind: 'ok', value };
    // Counts only, never the text.
    console.error(
      `[${tag}] unusable reply, finish reason:`,
      candidate?.finishReason ?? 'none',
      'tokens:',
      JSON.stringify(data.usageMetadata ?? {}),
    );
  }
  return { kind: 'unusable' };
}

/**
 * Calls Gemini. Google's models are sometimes briefly overloaded (503) or slow, so each model
 * is tried in turn, within the overall time limit, before telling the person to try again.
 */
async function callGemini(
  apiKey: string,
  payload: string,
  deadline: number,
  tag: string,
): Promise<{ data: GeminiResponse } | { busy: boolean }> {
  const models = [...new Set([process.env.GEMINI_MODEL || DEFAULT_MODEL, ...FALLBACK_MODELS])];
  let lastStatus = 0;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 2_000) break;
    try {
      const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: payload,
        signal: AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS, remaining)),
      });
      if (res.ok) return { data: (await res.json()) as GeminiResponse };
      // Status only: the error body can echo the request.
      lastStatus = res.status;
      console.error(`[${tag}]`, model, 'returned', res.status);
      // Only overloads, rate limits and missing models are worth trying another model for.
      if (![404, 429, 500, 503].includes(res.status)) break;
    } catch (err) {
      console.error(`[${tag}]`, model, 'failed:', err instanceof Error ? err.name : 'unknown error');
    }
  }
  return { busy: lastStatus === 429 || lastStatus === 503 };
}
