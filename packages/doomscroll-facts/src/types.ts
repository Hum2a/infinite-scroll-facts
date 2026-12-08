/** A single fact returned by the client. */
export interface Fact {
  id: string;
  text: string;
  /** BCP-47-style tag the API was asked for, usually `en` or `de`. */
  language: string;
  source: string;
  sourceUrl?: string;
  permalink?: string;
  /** True when the fact came from the built-in list because the network failed. */
  offline: boolean;
}

export interface FactOptions {
  /**
   * Language passed to the Useless Facts API.
   * The public API accepts `en` and `de`. Defaults to `en`.
   */
  language?: string;
  /** Cancels the in-flight request. Abort does not fall back to the offline list. */
  signal?: AbortSignal;
  /**
   * Calendar day used by {@link factOfTheDay} when the network is unavailable.
   * Defaults to the current UTC day. Ignored by `randomFact` and `facts`.
   */
  date?: Date;
}

export interface ApiFact {
  id?: unknown;
  text?: unknown;
  source?: unknown;
  source_url?: unknown;
  language?: unknown;
  permalink?: unknown;
}
