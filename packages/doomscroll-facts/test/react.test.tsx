import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FactFeed, useInfiniteFacts } from '../src/react';

let intersect: IntersectionObserverCallback | null = null;

class MockObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds = [];
  constructor(callback: IntersectionObserverCallback) {
    intersect = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {
    intersect = null;
  }
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

function jsonFact(id: string): Response {
  return new Response(
    JSON.stringify({
      id,
      text: `Fact ${id}`,
      source: 'djtech.net',
      source_url: 'http://example.test',
      language: 'en',
      permalink: `https://example.test/${id}`,
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function Harness({ pageSize = 2 }: { pageSize?: number }) {
  const state = useInfiniteFacts({ pageSize });
  const [clicks, setClicks] = useState(0);
  return (
    <div>
      <p data-testid="loading">{String(state.loading)}</p>
      <p data-testid="error">{state.error?.message ?? ''}</p>
      <p data-testid="count">{state.facts.length}</p>
      <ul>
        {state.facts.map((fact) => (
          <li key={fact.id}>{fact.text}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          setClicks((value) => value + 1);
          void state.loadMore();
        }}
      >
        more {clicks}
      </button>
      <div ref={state.sentinelRef} data-testid="sentinel" />
    </div>
  );
}

beforeEach(() => {
  intersect = null;
  vi.stubGlobal('IntersectionObserver', MockObserver);
  let n = 0;
  vi.stubGlobal('fetch', vi.fn(async () => {
    n += 1;
    return jsonFact(`n${n}`);
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useInfiniteFacts', () => {
  it('loads a page on mount and more when asked', async () => {
    render(<Harness pageSize={2} />);
    expect(await screen.findByText('Fact n1')).toBeTruthy();
    expect(screen.getByText('Fact n2')).toBeTruthy();
    expect(screen.getByTestId('count').textContent).toBe('2');
    expect(screen.getByTestId('loading').textContent).toBe('false');

    await act(async () => {
      screen.getByRole('button').click();
    });
    expect(await screen.findByText('Fact n3')).toBeTruthy();
    expect(screen.getByTestId('count').textContent).toBe('4');
  });

  it('loads another page when the sentinel intersects', async () => {
    render(<Harness pageSize={1} />);
    expect(await screen.findByText('Fact n1')).toBeTruthy();
    await act(async () => {
      intersect?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
    expect(await screen.findByText('Fact n2')).toBeTruthy();
  });

  it('shows an error when the page size is invalid', async () => {
    render(<Harness pageSize={0} />);
    expect(await screen.findByTestId('error')).toHaveProperty('textContent');
    expect(screen.getByTestId('error').textContent).toMatch(/1 to 25/);
    expect(screen.getByTestId('loading').textContent).toBe('false');
  });
});

describe('FactFeed', () => {
  it('renders facts without imposing styles', async () => {
    render(<FactFeed pageSize={2} className="feed" factClassName="card" />);
    expect(await screen.findByText('Fact n1')).toBeTruthy();
    const feed = document.querySelector('[data-doomscroll-feed]');
    expect(feed?.className).toBe('feed');
    expect(document.querySelector('[data-doomscroll-fact]')?.className).toBe('card');
    expect(feed?.getAttribute('style')).toBeNull();
  });

  it('uses a custom fact renderer', async () => {
    render(<FactFeed pageSize={1} renderFact={(fact) => <strong>custom {fact.text}</strong>} />);
    expect(await screen.findByText('custom Fact n1')).toBeTruthy();
  });
});
