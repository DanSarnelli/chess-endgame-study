import type { TablebaseResponse } from '../types/tablebase';

const API_BASE = 'https://tablebase.lichess.ovh/standard';
const RATE_LIMIT_COOLDOWN_MS = 60_000;

export class TablebaseRateLimitError extends Error {
  public readonly retryAfterMs: number;

  constructor(retryAfterMs = RATE_LIMIT_COOLDOWN_MS) {
    super('Lichess tablebase rate limit reached. Please wait a moment before trying again.');
    this.name = 'TablebaseRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

export class TablebaseApiError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'TablebaseApiError';
    this.status = status;
  }
}

const cache = new Map<string, TablebaseResponse>();
let cooldownUntil = 0;

function normalizeFenKey(fen: string): string {
  // Ignore halfmove/fullmove counters when caching, since Syzygy lookup depends on piece placement,
  // side to move, castling, and en passant square.
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(' ');
}

export function getRateLimitRemainingMs(): number {
  return Math.max(0, cooldownUntil - Date.now());
}

export function clearTablebaseCache(): void {
  cache.clear();
}

export async function fetchTablebase(
  fen: string,
  signal?: AbortSignal,
): Promise<TablebaseResponse> {
  const key = normalizeFenKey(fen);
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  const remaining = getRateLimitRemainingMs();
  if (remaining > 0) {
    throw new TablebaseRateLimitError(remaining);
  }

  const encodedFen = encodeURIComponent(fen.trim().replace(/ /g, '_'));
  const url = `${API_BASE}?fen=${encodedFen}`;

  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new TablebaseApiError(
      'Unable to reach the Lichess tablebase API. Check your internet connection and try again.',
    );
  }

  if (response.status === 429) {
    cooldownUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
    throw new TablebaseRateLimitError(RATE_LIMIT_COOLDOWN_MS);
  }

  if (!response.ok) {
    throw new TablebaseApiError(
      `Lichess tablebase API returned an error (HTTP ${response.status}).`,
      response.status,
    );
  }

  const data = (await response.json()) as TablebaseResponse;
  cache.set(key, data);
  return data;
}
