import { offlineFacts, pickDailyOffline, pickRandomOffline } from './fallback';
import type { ApiFact, Fact, FactOptions } from './types';

const API_ROOT = 'https://uselessfacts.jsph.pl/api/v2/facts';
const MAX_BATCH = 25;

export class FactFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FactFetchError';
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function languageOf(options: FactOptions): string {
  const language = options.language?.trim();
  return language ? language : 'en';
}

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const reason = signal.reason;
  if (reason instanceof Error) {
    if (!reason.name) reason.name = 'AbortError';
    throw reason;
  }
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  throw error;
}

function normalize(payload: ApiFact, language: string): Fact {
  if (typeof payload.id !== 'string' || typeof payload.text !== 'string' || payload.text.length === 0) {
    throw new FactFetchError('Useless Facts API returned an unexpected payload.');
  }
  return {
    id: payload.id,
    text: payload.text,
    language: typeof payload.language === 'string' ? payload.language : language,
    source: typeof payload.source === 'string' ? payload.source : 'uselessfacts.jsph.pl',
    sourceUrl: typeof payload.source_url === 'string' ? payload.source_url : undefined,
    permalink: typeof payload.permalink === 'string' ? payload.permalink : undefined,
    offline: false,
  };
}

async function fetchFact(kind: 'random' | 'today', options: FactOptions): Promise<Fact> {
  throwIfAborted(options.signal);
  const language = languageOf(options);
  const url = `${API_ROOT}/${kind}?language=${encodeURIComponent(language)}`;
  let response: Response;
  try {
    response = await fetch(url, {
      signal: options.signal,
      headers: { accept: 'application/json' },
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new FactFetchError(error instanceof Error ? error.message : 'Network request failed.');
  }
  if (!response.ok) {
    throw new FactFetchError(`Useless Facts API responded with ${response.status}.`);
  }
  let payload: ApiFact;
  try {
    payload = (await response.json()) as ApiFact;
  } catch {
    throw new FactFetchError('Useless Facts API returned invalid JSON.');
  }
  return normalize(payload, language);
}

/** One random fact. Falls back to the offline list when the request fails. */
export async function randomFact(options: FactOptions = {}): Promise<Fact> {
  try {
    return await fetchFact('random', options);
  } catch (error) {
    if (isAbortError(error)) throw error;
    return pickRandomOffline(languageOf(options));
  }
}

/**
 * The API's fact of the day. Offline, the same UTC date always selects the same fallback fact.
 */
export async function factOfTheDay(options: FactOptions = {}): Promise<Fact> {
  try {
    return await fetchFact('today', options);
  } catch (error) {
    if (isAbortError(error)) throw error;
    return pickDailyOffline(languageOf(options), options.date ?? new Date());
  }
}

/**
 * `count` unique facts. Duplicate API ids are skipped. If the network cannot
 * supply enough unique facts, the rest come from the offline list.
 * `count` must be an integer from 1 to 25.
 */
export async function facts(count: number, options: FactOptions = {}): Promise<Fact[]> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_BATCH) {
    throw new RangeError(`facts(count) expects an integer from 1 to ${MAX_BATCH}.`);
  }
  const seen = new Set<string>();
  const collected: Fact[] = [];
  const maxAttempts = count * 5;
  let attempts = 0;
  while (collected.length < count && attempts < maxAttempts) {
    attempts += 1;
    const fact = await randomFact(options);
    if (seen.has(fact.id)) continue;
    seen.add(fact.id);
    collected.push(fact);
  }
  if (collected.length < count) {
    for (const fact of offlineFacts(languageOf(options))) {
      if (collected.length >= count) break;
      if (seen.has(fact.id)) continue;
      seen.add(fact.id);
      collected.push(fact);
    }
  }
  return collected;
}
