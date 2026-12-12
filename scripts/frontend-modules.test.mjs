import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SUPPORTED_LOCALES,
  findMissingBindingKeys,
  interpolate,
  normalizeLocale,
  resolveLocalePreference,
  translate,
} from '../js/i18n.js';
import {
  BASE_POLL_MS,
  BASE_RECONNECT_MS,
  MAX_POLL_MS,
  MAX_RECONNECT_MS,
  STALL_GRACE_MS,
  STREAM_URLS,
  applyTrackFailure,
  applyTrackSuccess,
  computeNextPollDelay,
  computeReconnectDelay,
  createTickerState,
  nextStreamIndex,
  normalizeTrackPayload,
} from '../js/ticker/state.js';
import {
  getNowFileForLocale,
  isOfflineErrorMessage,
  isSafeHttpUrl,
  parseInline,
  parseMarkdownBlocks,
} from '../js/now-dialog/render.js';
import {
  DEFAULT_LOCAL_API_URL,
  DEFAULT_PROD_API_URL,
  formatLocalNick,
  formatUsersToggleLabel,
  maskToken,
  normalizeMotd,
  pushSystemLine,
  resolveIrcApiUrl,
} from '../js/irc/state.js';

test('i18n dictionaries cover every DOM binding for all supported locales', () => {
  for (const locale of SUPPORTED_LOCALES) {
    assert.deepEqual(findMissingBindingKeys(locale), []);
  }
  assert.equal(normalizeLocale('es-AR'), 'es');
  assert.equal(normalizeLocale('fr-FR'), null);
  assert.equal(interpolate('Could not load {file}.', { file: 'now.md' }), 'Could not load now.md.');
  assert.equal(translate('footer.now', 'es'), 'Ahora');
  assert.deepEqual(
    resolveLocalePreference({ search: '?lang=es', stored: 'en', browserLanguages: ['en-US'] }),
    { locale: 'es', shouldPersist: true }
  );
  assert.deepEqual(
    resolveLocalePreference({ search: '?lang=fr', stored: null, browserLanguages: ['es-MX'] }),
    { locale: 'es', shouldPersist: false }
  );
});

test('ticker state normalizes payloads and applies capped exponential backoff', () => {
  assert.equal(
    normalizeTrackPayload({ songs: [{ artist: ' Boards of Canada ', title: ' Roygbiv ' }] }),
    'Boards of Canada \u2014 Roygbiv'
  );
  assert.equal(normalizeTrackPayload({ songs: [{ title: 'Station ID' }] }), 'Station ID');
  assert.equal(normalizeTrackPayload({ songs: [] }), null);
  assert.equal(computeNextPollDelay(0), BASE_POLL_MS);
  assert.equal(computeNextPollDelay(1), BASE_POLL_MS * 2);
  assert.equal(computeNextPollDelay(2), BASE_POLL_MS * 4);
  assert.equal(computeNextPollDelay(10), MAX_POLL_MS);
  assert.deepEqual(STREAM_URLS, [
    'https://ice5.somafm.com/defcon-128-mp3',
    'https://ice4.somafm.com/defcon-128-mp3',
  ]);
  assert.equal(STALL_GRACE_MS, 12_000);
  assert.equal(nextStreamIndex(0), 1);
  assert.equal(nextStreamIndex(1), 0);
  assert.equal(computeReconnectDelay(0), BASE_RECONNECT_MS);
  assert.equal(computeReconnectDelay(1), BASE_RECONNECT_MS * 2);
  assert.equal(computeReconnectDelay(10), MAX_RECONNECT_MS);

  const initial = createTickerState();
  const s1 = applyTrackSuccess(initial, { songs: [{ artist: 'A', title: 'B' }] });
  assert.equal(s1.changed, true);
  assert.equal(s1.state.failures, 0);

  const s2 = applyTrackSuccess(s1.state, { songs: [{ artist: 'A', title: 'B' }] });
  assert.equal(s2.changed, false);

  const f1 = applyTrackFailure(s2.state);
  assert.equal(f1.state.status, 'error');
  assert.equal(f1.state.track, 'A \u2014 B');
  assert.equal(f1.state.failures, 1);
  assert.equal(f1.delayMs, BASE_POLL_MS * 2);
});

test('now-dialog parser outputs structured blocks and rejects unsafe URL schemes', () => {
  assert.equal(getNowFileForLocale('es'), 'now.es.md');
  assert.equal(getNowFileForLocale('en'), 'now.md');
  assert.equal(isSafeHttpUrl('https://defcon.org'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isOfflineErrorMessage('TypeError: Failed to fetch'), true);
  assert.equal(isOfflineErrorMessage('HTTP 404 (Not Found)'), false);

  const md = '# Now\n\nBuilding **radio** on [GitHub](https://github.com/defconradio).\n\n- <script>xss()</script>\n- [bad](javascript:alert(1))';
  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[0].level, 1);
  assert.deepEqual(blocks[1].children, [
    { type: 'text', value: 'Building ' },
    { type: 'strong', value: 'radio' },
    { type: 'text', value: ' on ' },
    { type: 'link', label: 'GitHub', href: 'https://github.com/defconradio' },
    { type: 'text', value: '.' },
  ]);
  assert.equal(blocks[2].type, 'list');
  assert.deepEqual(blocks[2].items[0], [{ type: 'text', value: '<script>xss()</script>' }]);
  assert.deepEqual(parseInline('[bad](javascript:alert(1))'), [
    { type: 'text', value: '[bad](javascript:alert(1))' },
  ]);
});

test('irc pure helpers mask tokens, resolve API base, and cap system lines', () => {
  assert.equal(resolveIrcApiUrl('localhost'), DEFAULT_LOCAL_API_URL);
  assert.equal(resolveIrcApiUrl('defcon.lat'), DEFAULT_PROD_API_URL);
  assert.equal(maskToken('dclat_1234567890'), 'dcla\u20267890');
  assert.equal(maskToken('short'), 'sh\u2026rt');
  assert.equal(formatLocalNick('alice@defcon.lat'), 'alice');
  assert.equal(formatUsersToggleLabel(1, false), '[+] 1 user');
  assert.equal(formatUsersToggleLabel(3, true), '[-] 3 users');
  assert.equal(normalizeMotd({ text: '' }), null);
  assert.deepEqual(normalizeMotd({ text: 'hi' }), { nick: 'gobot', time: '', text: 'hi' });
  assert.deepEqual(pushSystemLine(['a', 'b', 'c'], 'd', 3), ['b', 'c', 'd']);
});
