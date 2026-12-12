/**
 * Pure IRC dialog helpers (no DOM or network dependencies).
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
export const DEFAULT_PROD_API_URL = 'https://defcon-chat-api.onrender.com';
export const DEFAULT_LOCAL_API_URL = 'http://localhost:3000';

export function resolveIrcApiUrl(hostname) {
  return LOCAL_HOSTS.has(String(hostname || '').toLowerCase())
    ? DEFAULT_LOCAL_API_URL
    : DEFAULT_PROD_API_URL;
}

export function maskToken(token) {
  const value = String(token || '');
  return value.length <= 8
    ? `${value.slice(0, 2)}\u2026${value.slice(-2)}`
    : `${value.slice(0, 4)}\u2026${value.slice(-4)}`;
}

export function formatLocalNick(rawNick) {
  return String(rawNick || '').split('@')[0];
}

export function formatUsersToggleLabel(count, isExpanded) {
  const n = Number.isFinite(count) ? count : 0;
  return `${isExpanded ? '[-]' : '[+]'} ${n} user${n === 1 ? '' : 's'}`;
}

export function normalizeMotd(motd) {
  if (!motd || typeof motd.text !== 'string' || !motd.text) {
    return null;
  }
  return {
    nick: String(motd.nick || 'gobot'),
    time: String(motd.time || ''),
    text: motd.text,
  };
}

export function pushSystemLine(lines, text, maxLines = 3) {
  const next = [...lines, String(text)];
  while (next.length > maxLines) next.shift();
  return next;
}
