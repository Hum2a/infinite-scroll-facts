import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseArgs, runCli } from '../src/cli';

function jsonFact(id: string): Response {
  return new Response(
    JSON.stringify({
      id,
      text: `Fact ${id}`,
      source: 'djtech.net',
      language: 'en',
      permalink: `https://example.test/${id}`,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseArgs', () => {
  it('reads count, json, and language', () => {
    expect(parseArgs(['--count', '3', '--json', '--language', 'de'])).toEqual({
      count: 3,
      json: true,
      language: 'de',
      help: false,
    });
    expect(parseArgs(['--count=2', '--language=en']).count).toBe(2);
  });

  it('rejects unknown flags and a bad count', () => {
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown argument/);
    expect(() => parseArgs(['--count', '0'])).toThrow(/positive integer/);
  });
});

describe('runCli', () => {
  it('prints one fact by default and JSON when asked', async () => {
    let n = 0;
    const fetchMock = vi.fn(async () => {
      n += 1;
      return jsonFact(`c${n}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const logs: string[] = [];
    const errors: string[] = [];
    const io = {
      log: (message: string) => logs.push(message),
      error: (message: string) => errors.push(message),
    };

    expect(await runCli([], io)).toBe(0);
    expect(logs).toEqual(['Fact c1']);

    logs.length = 0;
    expect(await runCli(['--count', '2', '--json', '--language', 'de'], io)).toBe(0);
    const parsed = JSON.parse(logs[0] ?? '[]') as Array<{ id: string }>;
    expect(parsed.map((fact) => fact.id)).toEqual(['c2', 'c3']);
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls.filter((url) => url.includes('language=de'))).toHaveLength(2);
    expect(errors).toEqual([]);
  });

  it('returns a non-zero code for bad arguments', async () => {
    const errors: string[] = [];
    const code = await runCli(['--count'], { log: () => {}, error: (message) => errors.push(message) });
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/Missing value/);
  });
});
