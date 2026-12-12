/**
 * Pure radio ticker state helpers (no DOM or network dependencies).
 * Normalizes SomaFM track payloads and computes capped exponential retry backoff.
 */

export const BASE_POLL_MS = 15_000;
export const MAX_POLL_MS = 120_000;
export const BASE_RECONNECT_MS = 2_000;
export const MAX_RECONNECT_MS = 30_000;
export const STALL_GRACE_MS = 12_000;
export const STREAM_URLS = Object.freeze([
  'https://ice5.somafm.com/defcon-128-mp3',
  'https://ice4.somafm.com/defcon-128-mp3',
]);

export function createTickerState() {
  return {
    status: 'idle', // 'idle' | 'playing' | 'error'
    track: '',
    failures: 0,
  };
}

export function normalizeTrackPayload(payload) {
  const song = payload && Array.isArray(payload.songs) ? payload.songs[0] : null;
  if (!song || typeof song !== 'object') return null;
  const title = typeof song.title === 'string' ? song.title.trim() : '';
  const artist = typeof song.artist === 'string' ? song.artist.trim() : '';
  if (artist && title) return `${artist} \u2014 ${title}`;
  return title || artist || null;
}

export function computeNextPollDelay(failures, { baseMs = BASE_POLL_MS, maxMs = MAX_POLL_MS } = {}) {
  const count = Number.isFinite(failures) && failures > 0 ? Math.floor(failures) : 0;
  return Math.min(maxMs, baseMs * 2 ** Math.min(count, 6));
}

export function computeReconnectDelay(
  failures,
  { baseMs = BASE_RECONNECT_MS, maxMs = MAX_RECONNECT_MS } = {}
) {
  const count = Number.isFinite(failures) && failures > 0 ? Math.floor(failures) : 0;
  return Math.min(maxMs, baseMs * 2 ** Math.min(count, 4));
}

export function nextStreamIndex(index, total = STREAM_URLS.length) {
  const size = Number.isInteger(total) && total > 0 ? total : STREAM_URLS.length;
  const current = Number.isInteger(index) ? index : 0;
  return (current + 1) % size;
}

export function applyTrackSuccess(state, payload) {
  const normalized = normalizeTrackPayload(payload);
  const nextTrack = normalized ?? state.track;
  return {
    state: {
      status: 'playing',
      track: nextTrack,
      failures: 0,
    },
    changed: Boolean(nextTrack && nextTrack !== state.track),
    delayMs: computeNextPollDelay(0),
  };
}

export function applyTrackFailure(state) {
  const failures = (state.failures || 0) + 1;
  return {
    state: {
      status: 'error',
      track: state.track,
      failures,
    },
    changed: false,
    delayMs: computeNextPollDelay(failures),
  };
}
