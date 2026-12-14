import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App, { dedupeFacts } from './App';

function factResponse(id, text = `Fact ${id}`) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ id, text }),
  });
}

// Queue one mocked fetch result per request, in order. Entries are either
// a fact id (success), an Error (rejected request), or a raw response
// object (e.g. a non-OK HTTP status). Once the queue runs out the last
// entry repeats.
function mockFetchSequence(sequence) {
  let call = 0;
  global.fetch = jest.fn(() => {
    const entry = sequence[Math.min(call, sequence.length - 1)];
    call += 1;
    if (entry instanceof Error) {
      return Promise.reject(entry);
    }
    if (entry != null && typeof entry === 'object') {
      return Promise.resolve(entry);
    }
    return factResponse(entry);
  });
  return global.fetch;
}

const ids = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

afterEach(() => {
  jest.restoreAllMocks();
  delete global.fetch;
});

describe('dedupeFacts', () => {
  test('drops duplicate ids within a batch and against earlier batches', () => {
    const seen = new Set(['already-shown']);
    const result = dedupeFacts(
      [
        { id: 'a', text: 'A' },
        { id: 'a', text: 'A again' },
        { id: 'already-shown', text: 'Old' },
        { id: 'b', text: 'B' },
        { id: null, text: 'No id' },
      ],
      seen
    );
    expect(result).toEqual([
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ]);
    // A second batch dedupes against the first.
    expect(dedupeFacts([{ id: 'a', text: 'A' }, { id: 'c', text: 'C' }], seen)).toEqual([
      { id: 'c', text: 'C' },
    ]);
  });
});

describe('App feed', () => {
  test('first load renders the initial batch of ten facts', async () => {
    const fetchMock = mockFetchSequence(ids(1, 10));
    render(<App />);

    expect(await screen.findByText('Fact 1')).toBeInTheDocument();
    expect(await screen.findByText('Fact 10')).toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(10);
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://uselessfacts.jsph.pl/random.json?language=en'
    );
    expect(screen.getByRole('button', { name: /load more funky facts/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('Load More appends the next batch', async () => {
    mockFetchSequence(ids(1, 20));
    render(<App />);
    expect(await screen.findByText('Fact 10')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /load more funky facts/i }));

    expect(await screen.findByText('Fact 20')).toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(20);
    // Earlier facts are still there, in order.
    const cards = [...document.querySelectorAll('.fact-card p')].map((el) => el.textContent);
    expect(cards[0]).toBe('Fact 1');
    expect(cards[19]).toBe('Fact 20');
  });

  test('duplicate ids are not rendered twice, within or across batches', async () => {
    // Initial batch repeats id 1 three times; the load-more batch repeats
    // ids already on screen (2 and 3) alongside new ones.
    mockFetchSequence([1, 2, 1, 3, 4, 5, 6, 7, 1, 8, 2, 3, 9, 10, 11, 12, 13, 14, 15, 16]);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<App />);

    expect(await screen.findByText('Fact 8')).toBeInTheDocument();
    expect(screen.getAllByText('Fact 1')).toHaveLength(1);
    expect(document.querySelectorAll('.fact-card')).toHaveLength(8);

    fireEvent.click(screen.getByRole('button', { name: /load more funky facts/i }));
    expect(await screen.findByText('Fact 16')).toBeInTheDocument();
    expect(screen.getAllByText('Fact 2')).toHaveLength(1);
    expect(screen.getAllByText('Fact 3')).toHaveLength(1);
    expect(document.querySelectorAll('.fact-card')).toHaveLength(16);
    // No React duplicate-key warning at any point.
    expect(consoleError.mock.calls.flat().join(' ')).not.toMatch(/same key|duplicate/i);
  });

  test('a failed batch shows an error with Retry and the feed continues after retry', async () => {
    // All 10 initial requests fail, then the retry succeeds.
    mockFetchSequence([
      ...Array.from({ length: 10 }, () => new Error('offline')),
      ...ids(101, 110),
    ]);
    render(<App />);

    const retry = await screen.findByRole('button', { name: /retry/i });
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i);
    // The feed has not ended: no end message.
    expect(screen.queryByText(/no more facts/i)).not.toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(0);

    fireEvent.click(retry);
    expect(await screen.findByText('Fact 101', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText('Fact 110')).toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(10);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  test('partial failure keeps the facts that arrived and Retry fetches only the missing ones', async () => {
    // 7 succeed, 3 fail; the retry asks for 3 more.
    const fetchMock = mockFetchSequence([
      ...ids(1, 7),
      new Error('rate limited'),
      new Error('rate limited'),
      new Error('rate limited'),
      ...ids(8, 10),
    ]);
    render(<App />);

    expect(await screen.findByText('Fact 7')).toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(7);
    const retry = await screen.findByRole('button', { name: /retry/i });

    fireEvent.click(retry);
    expect(await screen.findByText('Fact 10', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(document.querySelectorAll('.fact-card')).toHaveLength(10);
    // 10 initial + exactly 3 retried, not a whole new batch.
    expect(fetchMock).toHaveBeenCalledTimes(13);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  test('a non-OK HTTP response counts as a failure with Retry', async () => {
    mockFetchSequence([
      ...Array.from({ length: 10 }, () => ({
        ok: false,
        status: 429,
        json: () => Promise.resolve({}),
      })),
      ...ids(201, 210),
    ]);
    render(<App />);

    const retry = await screen.findByRole('button', { name: /retry/i });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(retry);
    expect(await screen.findByText('Fact 201', {}, { timeout: 3000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  test('does not log fetched facts to the console', async () => {
    mockFetchSequence(ids(1, 10));
    const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    render(<App />);
    expect(await screen.findByText('Fact 10')).toBeInTheDocument();
    expect(consoleLog).not.toHaveBeenCalled();
  });
});
