import { fireEvent, render, screen } from '@testing-library/react';
import App, { dedupeFacts } from './App';

function factResponse(id, text = `Fact ${id}`) {
  return Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ id, text }),
  });
}

// Queue one mocked fetch result per request, in order. Entries are either
// a fact id (success) or an Error (rejected request).
function mockFetchSequence(sequence) {
  let call = 0;
  global.fetch = jest.fn(() => {
    const entry = sequence[Math.min(call, sequence.length - 1)];
    call += 1;
    return entry instanceof Error ? Promise.reject(entry) : factResponse(entry);
  });
  return global.fetch;
}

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
  test('renders each fact once even when the API repeats ids', async () => {
    // Initial batch of 10, with id 1 returned three times.
    mockFetchSequence([1, 2, 1, 3, 4, 5, 6, 7, 1, 8]);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<App />);

    expect(await screen.findByText('Fact 8')).toBeInTheDocument();
    expect(screen.getAllByText('Fact 1')).toHaveLength(1);
    expect(document.querySelectorAll('.fact-card')).toHaveLength(8);
    // No React duplicate-key warning.
    expect(consoleError.mock.calls.flat().join(' ')).not.toMatch(/same key|duplicate/i);
  });

  test('a failed batch shows an error with Retry and the feed continues after retry', async () => {
    // All 10 initial requests fail, then the retry succeeds.
    mockFetchSequence([
      ...Array.from({ length: 10 }, () => new Error('offline')),
      101, 102, 103, 104, 105, 106, 107, 108, 109, 110,
    ]);
    render(<App />);

    const retry = await screen.findByRole('button', { name: /retry/i });
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i);
    // The feed has not ended: no end message.
    expect(screen.queryByText(/no more facts/i)).not.toBeInTheDocument();

    fireEvent.click(retry);
    expect(await screen.findByText('Fact 101', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('does not log fetched facts to the console', async () => {
    mockFetchSequence([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    render(<App />);
    expect(await screen.findByText('Fact 10')).toBeInTheDocument();
    expect(consoleLog).not.toHaveBeenCalled();
  });
});
