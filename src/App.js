// Import necessary libraries
import React from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import './App.css'; // Import your normal CSS file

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
    <div className="app-container">
      <header className="app-header">
        <img src="/logo.png" alt="Logo" className="app-logo" />
        <p className="animated-subtitle">Neural Interface: Accessing Random Data Fragments...</p>
      </header>

      <main className="app-main">
        <InfiniteScroll
          dataLength={facts.length}
          next={() => fetchFacts(1)}
          hasMore={hasMore}
          loader={<h4 className="loader">Loading awesome facts...</h4>}
          endMessage={<p className="end-message">No more facts... for now! 🚀</p>}
        >
          <div className="facts-list">
            {facts.map((fact) => (
              <div key={fact.id} className="fact-card animated-card">
                <p>{fact.text}</p>
              </div>
            ))}
          </div>
        </InfiniteScroll>
        {error && (
          <div className="fetch-error" role="alert">
            <p>{error}</p>
            <button onClick={retryFailedFacts} className="retry-button animated-button">
              Retry
            </button>
          </div>
        )}
        <button onClick={loadMoreFacts} className="load-more-button animated-button">Load More Funky Facts</button>
      </main>

      <footer className="app-footer">
        <p>&copy; {new Date().getFullYear()} Funky Facts Co. Made with 💖 for trivia enthusiasts.</p>
      </footer>
    </div>
  );
};

export default App;
