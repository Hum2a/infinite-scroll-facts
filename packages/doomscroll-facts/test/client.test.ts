import { afterEach, describe, expect, it, vi } from 'vitest';
import { factOfTheDay, facts, randomFact } from '../src/client';

const live = {
  id: 'live-1',
  text: 'A live fact.',
  source: 'djtech.net',
  source_url: 'http://example.test/source',
  language: 'en',
  permalink: 'https://uselessfacts.jsph.pl/api/v2/facts/live-1',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('randomFact', () => {
  it('returns a normalized fact and forwards the language', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe('/api/v2/facts/random');
      expect(url.searchParams.get('language')).toBe('de');
      return jsonResponse({ ...live, language: 'de' });
    });
    vi.stubGlobal('fetch', fetchMock);
    const fact = await randomFact({ language: 'de' });
    expect(fact).toMatchObject({
      id: 'live-1',
      text: 'A live fact.',
      language: 'de',
      source: 'djtech.net',
      sourceUrl: 'http://example.test/source',
      permalink: live.permalink,
      offline: false,
    });
  });

  it('uses the offline list when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline');
    }));
    const fact = await randomFact();
    expect(fact.offline).toBe(true);
    expect(fact.source).toBe('offline');
    expect(fact.text.length).toBeGreaterThan(0);
    expect(fact.id.startsWith('offline-en-')).toBe(true);
  });

  it('does not fall back when the caller aborts', async () => {
    const controller = new AbortController();
    vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.signal).toBe(controller.signal);
      controller.abort();
      throw Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' });
    }));
    await expect(randomFact({ signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects immediately when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(randomFact({ signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('factOfTheDay', () => {
  it('calls the today endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain('/api/v2/facts/today');
      return jsonResponse(live);
    }));
    const fact = await factOfTheDay();
    expect(fact.id).toBe('live-1');
    expect(fact.offline).toBe(false);
  });

  it('picks a stable offline fact for a given UTC day', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ nope: true }, 503)));
    const date = new Date('2026-12-08T15:00:00.000Z');
    const first = await factOfTheDay({ date });
    const second = await factOfTheDay({ date });
    expect(first).toEqual(second);
    expect(first.offline).toBe(true);
  });
});

describe('facts', () => {
  it('dedupes repeated API ids and fills the rest offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(live)));
    const batch = await facts(4);
    expect(batch).toHaveLength(4);
    expect(new Set(batch.map((fact) => fact.id)).size).toBe(4);
    expect(batch[0]).toMatchObject({ id: 'live-1', offline: false });
    expect(batch.slice(1).every((fact) => fact.offline)).toBe(true);
  });

  it('returns unique live facts when the API does', async () => {
    let n = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      n += 1;
      return jsonResponse({ ...live, id: `live-${n}`, text: `Fact ${n}` });
    }));
    const batch = await facts(3, { language: 'en' });
    expect(batch.map((fact) => fact.id)).toEqual(['live-1', 'live-2', 'live-3']);
    expect(batch.every((fact) => fact.offline === false)).toBe(true);
  });

  it('rejects a count outside 1..25', async () => {
    await expect(facts(0)).rejects.toBeInstanceOf(RangeError);
    await expect(facts(26)).rejects.toBeInstanceOf(RangeError);
    await expect(facts(1.5)).rejects.toBeInstanceOf(RangeError);
  });
});
