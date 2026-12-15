// Import necessary libraries
import React from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import './App.css';
import Aurora from './components/react-bits/Aurora';
import Particles from './components/react-bits/Particles';
import SplitText from './components/react-bits/SplitText';
import DecryptedText from './components/react-bits/DecryptedText';
import { ScrollVelocity } from './components/react-bits/ScrollVelocity';
import CountUp from './components/react-bits/CountUp';
import SpotlightCard from './components/react-bits/SpotlightCard';
import Magnet from './components/react-bits/Magnet';
import ClickSpark from './components/react-bits/ClickSpark';
import GradientText from './components/react-bits/GradientText';
import ShinyText from './components/react-bits/ShinyText';

const FACT_API_URL = 'https://uselessfacts.jsph.pl/random.json?language=en';
const FACTS_PER_BATCH = 10; // Number of facts to load initially and on button click
const MAX_RETRY_DELAY_MS = 4000;

// Drop facts whose id has already been seen (the API can return the same
// fact twice), keeping the first occurrence. Mutates `seenIds` to record
// the ids that survive, so later batches dedupe against earlier ones too.
export function dedupeFacts(incoming, seenIds) {
  const unique = [];
  for (const fact of incoming) {
    if (fact == null || fact.id == null || seenIds.has(fact.id)) {
      continue;
    }
    seenIds.add(fact.id);
    unique.push({ id: fact.id, text: fact.text });
  }
  return unique;
}

async function fetchOneFact() {
  const response = await fetch(FACT_API_URL);
  if (!response.ok) {
    throw new Error(`Fact request failed with status ${response.status}`);
  }
  const data = await response.json();
  if (data == null || data.id == null || typeof data.text !== 'string') {
    throw new Error('Fact response was missing an id or text');
  }
  return { id: data.id, text: data.text };
}

const App = () => {
  const [facts, setFacts] = React.useState([]);
  // A failed request is transient: the feed never ends because of one, so
  // hasMore stays true and the error state below offers a Retry instead.
  const [hasMore] = React.useState(true);
  const [error, setError] = React.useState(null);
  const seenIdsRef = React.useRef(new Set());
  const failedCountRef = React.useRef(0);
  const retryAttemptRef = React.useRef(0);
  const initialLoadStartedRef = React.useRef(false);
  const [query, setQuery] = React.useState('');
  const [copiedId, setCopiedId] = React.useState(null);
  const [reducedMotion, setReducedMotion] = React.useState(
    () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  React.useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  const visibleFacts = query.trim()
    ? facts.filter((f) => f.text.toLowerCase().includes(query.trim().toLowerCase()))
    : facts;
  const copyFact = async (fact) => {
    try { await navigator.clipboard.writeText(fact.text); setCopiedId(fact.id); } catch { setCopiedId(null); }
  };
  const shareFact = async (fact) => {
    if (navigator.share) { try { await navigator.share({ title: 'DOOM SCROLL OVERDRIVE', text: fact.text, url: 'https://doomscroll.humza.website' }); } catch {} }
    else copyFact(fact);
  };

  // Fetch a batch in parallel. Partial failures still show the facts that
  // arrived; the failures surface as an error with a Retry control.
  const fetchFacts = React.useCallback(async (count) => {
    const results = await Promise.allSettled(
      Array.from({ length: count }, () => fetchOneFact())
    );
    const fetched = results
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.value);
    const failures = results.length - fetched.length;

    const newFacts = dedupeFacts(fetched, seenIdsRef.current);
    if (newFacts.length > 0) {
      setFacts((prevFacts) => [...prevFacts, ...newFacts]);
    }

    if (failures > 0) {
      failedCountRef.current = failures;
      setError('Some facts could not be loaded. Check your connection and try again.');
    } else {
      failedCountRef.current = 0;
      retryAttemptRef.current = 0;
      setError(null);
    }
  }, []);

  React.useEffect(() => {
    // Guard against React StrictMode double-invoking the effect in dev,
    // which would otherwise fetch (and show) two initial batches.
    if (initialLoadStartedRef.current) {
      return;
    }
    initialLoadStartedRef.current = true;
    fetchFacts(FACTS_PER_BATCH);
  }, [fetchFacts]);

  const loadMoreFacts = () => fetchFacts(FACTS_PER_BATCH);

  const retryFailedFacts = async () => {
    // Small exponential backoff so a rate-limited API is not hammered.
    const delay = Math.min(500 * 2 ** retryAttemptRef.current, MAX_RETRY_DELAY_MS);
    retryAttemptRef.current += 1;
    await new Promise((resolve) => setTimeout(resolve, delay));
    await fetchFacts(failedCountRef.current || FACTS_PER_BATCH);
  };

  return (
    <ClickSpark sparkColor="#7cff67" sparkCount={10} sparkRadius={36}>
    <div className="app-container">
      <div className="bg-layer" aria-hidden="true">
        {!reducedMotion && <Aurora colorStops={['#ff2ea6', '#5227FF', '#00e5ff']} amplitude={1.4} blend={0.65} speed={0.9} />}
        {!reducedMotion && <Particles particleCount={160} particleColors={['#7cff67', '#ff2ea6', '#00e5ff', '#ffffff']} particleBaseSize={90} speed={0.12} />}
        <div className="bg-grid" />
      </div>
      <header className="app-header">
        <p className="eyebrow"><ShinyText text="NEURAL INTERFACE // RANDOM DATA FRAGMENTS" speed={3} /></p>
        {reducedMotion ? <h1 className="mega-title">DOOM SCROLL OVERDRIVE</h1> : (
          <SplitText text="DOOM SCROLL OVERDRIVE" tag="h1" className="mega-title" delay={35} duration={0.9} splitType="chars" textAlign="center" trigger="load" />
        )}
        <p className="animated-subtitle">
          <DecryptedText text="Endless useless facts. Zero escape. Scroll forever." animateOn="view" speed={18} maxIterations={6} />
        </p>
        <div className="hud" role="status" aria-label="Facts loaded">
          <span className="hud-item"><CountUp to={facts.length} duration={0.8} className="hud-num" /> facts absorbed</span>
          <span className="hud-item">∞ remaining</span>
          <span className="hud-item">brain: fully cooked</span>
        </div>
        <label className="search-box">
          <span>Search loaded facts</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter the doom…" />
        </label>
      </header>
      {!reducedMotion && (
        <div className="marquee-wrap" aria-hidden="true">
          <ScrollVelocity texts={['DOOM SCROLL ✦ OVERDRIVE ✦ USELESS FACTS ✦ NO ESCAPE ✦']} velocity={70} className="marquee-text" />
        </div>
      )}
      <main className="app-main">
        <InfiniteScroll
          dataLength={facts.length}
          next={() => fetchFacts(1)}
          hasMore={hasMore}
          loader={<h4 className="loader">Loading awesome facts...</h4>}
          endMessage={<p className="end-message">No more facts... for now! 🚀</p>}
        >
          <div className="facts-list">
            {visibleFacts.map((fact, i) => (
              <SpotlightCard key={fact.id} className="fact-card animated-card" spotlightColor="rgba(124,255,103,0.28)">
                <span className="fact-index">#{String(i + 1).padStart(3, '0')}</span>
                <p>{fact.text}</p>
                <div className="fact-actions">
                  <button type="button" onClick={() => copyFact(fact)}>{copiedId === fact.id ? 'Copied!' : 'Copy'}</button>
                  <button type="button" onClick={() => shareFact(fact)}>Share</button>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </InfiniteScroll>
        {query && visibleFacts.length === 0 && <p className="no-results">No loaded facts match “{query}” — keep scrolling, the doom provides.</p>}
        {error && (
          <div className="fetch-error" role="alert">
            <p>{error}</p>
            <button onClick={retryFailedFacts} className="retry-button animated-button">Retry</button>
          </div>
        )}
        <Magnet padding={90} magnetStrength={3} disabled={reducedMotion}>
          <button onClick={loadMoreFacts} className="load-more-button animated-button">Load More Funky Facts</button>
        </Magnet>
      </main>
      <footer className="app-footer">
        <GradientText colors={['#7cff67', '#ff2ea6', '#00e5ff']} animationSpeed={6}>
          {`© ${new Date().getFullYear()} Funky Facts Co. Made with 💖 for trivia enthusiasts.`}
        </GradientText>
      </footer>
    </div>
    </ClickSpark>
  );
};

export default App;
