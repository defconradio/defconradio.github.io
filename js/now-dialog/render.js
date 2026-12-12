/**
 * Pure Markdown parser for now.md / now.es.md (no DOM dependencies).
 * Emits structured block and inline tokens rendered via createElement/textContent
 * so raw HTML inside Markdown is always treated as literal text.
 */

export const NOW_CONTENT = Object.freeze({
  en: 'now.md',
  es: 'now.es.md',
});

export function getNowFileForLocale(locale) {
  return locale === 'es' ? NOW_CONTENT.es : NOW_CONTENT.en;
}

export function isOfflineErrorMessage(message) {
  return /net::(ERR_|ENOT|ECONN)|Failed to fetch|HTTP 0|TypeError|NetworkError/i.test(String(message || ''));
}

export function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseInline(text) {
  const input = String(text || '');
  const tokens = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      if (isSafeHttpUrl(match[2])) {
        tokens.push({ type: 'link', label: match[1], href: match[2] });
      } else {
        tokens.push({ type: 'text', value: match[0] });
      }
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'strong', value: match[3] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return tokens;
}

export function parseMarkdownBlocks(markdown) {
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let currentList = null;

  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flushList();
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        children: parseInline(heading[2]),
      });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (!currentList) {
        currentList = { type: 'list', items: [] };
      }
      currentList.items.push(parseInline(trimmed.replace(/^[-*]\s+/, '')));
      continue;
    }

    flushList();
    blocks.push({
      type: 'paragraph',
      children: parseInline(trimmed),
    });
  }

  flushList();
  return blocks;
}
