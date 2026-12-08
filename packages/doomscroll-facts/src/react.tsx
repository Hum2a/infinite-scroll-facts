import { useCallback, useEffect, useRef, useState, type ReactNode, type RefCallback } from 'react';
import { facts as fetchFacts, isAbortError } from './client';
import type { Fact } from './types';

export interface UseInfiniteFactsOptions {
  language?: string;
  /** Facts requested each time the sentinel intersects or `loadMore` runs. Default 8. */
  pageSize?: number;
  root?: Element | null;
  rootMargin?: string;
}

export interface UseInfiniteFactsResult {
  facts: Fact[];
  loading: boolean;
  error: Error | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  /** Attach to a sentinel element placed after the list. */
  sentinelRef: RefCallback<Element>;
}

export function useInfiniteFacts(options: UseInfiniteFactsOptions = {}): UseInfiniteFactsResult {
  const pageSize = options.pageSize ?? 8;
  const language = options.language ?? 'en';
  const root = options.root ?? null;
  const rootMargin = options.rootMargin ?? '240px';

  const [items, setItems] = useState<Fact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const seen = useRef(new Set<string>());
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      observer.current?.disconnect();
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current) return;
    loadingRef.current = true;
    if (mounted.current) {
      setLoading(true);
      setError(null);
    }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const batch = await fetchFacts(pageSize, { language, signal: controller.signal });
      if (!mounted.current || controller.signal.aborted) return;
      const fresh = batch.filter((fact) => {
        if (seen.current.has(fact.id)) return false;
        seen.current.add(fact.id);
        return true;
      });
      if (fresh.length === 0) {
        hasMoreRef.current = false;
        setHasMore(false);
      } else {
        setItems((previous) => [...previous, ...fresh]);
      }
    } catch (caught) {
      if (isAbortError(caught) || !mounted.current) return;
      const next = caught instanceof Error ? caught : new Error(String(caught));
      setError(next);
    } finally {
      loadingRef.current = false;
      if (mounted.current) setLoading(false);
    }
  }, [language, pageSize]);

  useEffect(() => {
    seen.current = new Set();
    hasMoreRef.current = true;
    setItems([]);
    setHasMore(true);
    setError(null);
    void loadMore();
  }, [loadMore]);

  const sentinelRef = useCallback<RefCallback<Element>>(
    (node) => {
      observer.current?.disconnect();
      observer.current = null;
      if (!node || typeof IntersectionObserver === 'undefined') return;
      const next = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) void loadMore();
        },
        { root, rootMargin },
      );
      next.observe(node);
      observer.current = next;
    },
    [loadMore, root, rootMargin],
  );

  return { facts: items, loading, error, hasMore, loadMore, sentinelRef };
}

export interface FactFeedProps {
  language?: string;
  pageSize?: number;
  className?: string;
  factClassName?: string;
  renderFact?: (fact: Fact) => ReactNode;
  renderLoader?: () => ReactNode;
  renderError?: (error: Error, retry: () => void) => ReactNode;
  renderEnd?: () => ReactNode;
}

/** Unstyled feed. Pass `className` / `factClassName`, or target `[data-doomscroll-feed]`. */
export function FactFeed({
  language,
  pageSize,
  className,
  factClassName,
  renderFact,
  renderLoader,
  renderError,
  renderEnd,
}: FactFeedProps) {
  const state = useInfiniteFacts({ language, pageSize });
  return (
    <div className={className} data-doomscroll-feed="">
      {state.facts.map((fact) => (
        <article key={fact.id} className={factClassName} data-doomscroll-fact="" data-offline={fact.offline ? '' : undefined}>
          {renderFact ? renderFact(fact) : fact.text}
        </article>
      ))}
      {state.loading
        ? renderLoader
          ? renderLoader()
          : <p data-doomscroll-status="loading">Loading…</p>
        : null}
      {state.error
        ? renderError
          ? renderError(state.error, () => {
              void state.loadMore();
            })
          : <p data-doomscroll-status="error">{state.error.message}</p>
        : null}
      {state.hasMore ? <div ref={state.sentinelRef} data-doomscroll-sentinel="" /> : renderEnd ? renderEnd() : null}
    </div>
  );
}

export type { Fact };
