/**
 * DEF CON Radio - Main Script
 * Minimal: Top-Right Radio Live Stream Controller with Live Track Ticker
 */

/**
 * Translation layer, imported as a module so index.html needs no extra
 * <script> tag. Every DOMContentLoaded handler awaits it, so localized strings
 * are available before anything is written to the page.
 */
let i18n = null;

// --- dialog switching ---------------------------------------------------
// The footer (Now / GitHub / Let's talk) sits inside a modal dialog's inert
// region, so a click there lands on the dialog backdrop instead of the
// button. A backdrop click over another dialog's button therefore means
// "switch to that dialog", and closes must not hand focus back to the footer
// button we are leaving - the newly opened dialog receives it instead.
let suppressFocusReturn = false;

function isBackdropClick(dialog, event) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.target === dialog &&
    (event.clientX < rect.left || event.clientX > rect.right ||
     event.clientY < rect.top || event.clientY > rect.bottom)
  );
}

function insideRect(event, el) {
  const rect = el.getBoundingClientRect();
  return (
    event.clientX >= rect.left && event.clientX <= rect.right &&
    event.clientY >= rect.top && event.clientY <= rect.bottom
  );
}

function closeWithoutFocusReturn(dialog, button) {
  suppressFocusReturn = true;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
  button.setAttribute('aria-expanded', 'false');
  suppressFocusReturn = false;
}

/**
 * Dynamic import() needs CORS, which a file:// page cannot satisfy, so the same
 * file is retried as a classic <script> (classic scripts are exempt from CORS).
 */
function loadI18nAsClassicScript() {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'i18n.js';
    script.onload = () => resolve(window.DEFCON_I18N || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

const i18nReady = import('./i18n.js')
  .then((module) => {
    i18n = module.default || window.DEFCON_I18N || null;
    return i18n;
  })
  .catch(async (err) => {
    console.warn('i18n.js import failed; retrying as a classic script:', err);
    i18n = await loadI18nAsClassicScript();
    return i18n;
  });

/**
 * English copy for the keys this script uses itself. It is the safety net for
 * the case i18n.js cannot cover, so a bare translation key never reaches the
 * screen.
 */
const FALLBACK_MESSAGES = {
  'radio.play': 'Play DEF CON Radio live stream',
  'radio.pause': 'Pause DEF CON Radio live stream',
  'now.desc': 'A simulated Linux terminal window that types the command "{command}" and prints the contents of the current focus page.',
  'now.errorTitle': 'Could not load {file}.',
  'now.errorReason': 'Reason:',
  'now.offline': 'The site is unreachable right now \u2014 check your connection or reload.',
  'now.attemptedAt': 'Last attempt: {time}.',
  'now.retry': 'Retry:',
  'now.retryAction': 'try again',
  'now.unknownError': 'unknown error',
};

function t(key, vars) {
  if (i18n) return i18n.t(key, vars);

  let value = FALLBACK_MESSAGES[key] || key;
  if (vars) {
    value = value.replace(/\{(\w+)\}/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
    );
  }
  return value;
}

document.addEventListener('DOMContentLoaded', async () => {
  // Run viewport motion/visibility and gesture guards immediately without blocking on i18n.
  initReducedMotion();
  initMobileFullscreen();
  await i18nReady;
  initRadioPlayer();
  initNowPanel();
  initIrcPanel();
});

/**
 * Pause the decorative looping background video and CSS animations when the
 * visitor prefers reduced motion, enables Save-Data, or switches to another tab.
 */
function initReducedMotion() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const video = document.querySelector('.free-area-video video');

  function apply() {
    const hidden = document.hidden;
    document.documentElement.classList.toggle('is-hidden', hidden);
    if (!video) return;
    if (reduceMotion.matches || saveData || hidden) {
      video.pause();
      if (reduceMotion.matches || saveData) {
        video.removeAttribute('autoplay');
      }
    } else if (video.paused) {
      video.play().catch(() => {});
    }
  }

  apply();
  document.addEventListener('visibilitychange', apply);
  if (typeof reduceMotion.addEventListener === 'function') {
    reduceMotion.addEventListener('change', apply);
  }
}

/**
 * Real-time Live Radio Player with Track Metadata Ticker
 */
function initRadioPlayer() {
  const audio = document.getElementById('radioAudio');
  const playBtn = document.getElementById('radioPlayBtn');
  const playIcon = document.getElementById('radioPlayIcon');
  const trackInfo = document.getElementById('radioTrackInfo');
  const trackText = document.getElementById('radioTrackText');

  if (!audio || !playBtn || !playIcon) return;

  // Set default volume (0.2 from valentina)
  audio.volume = 0.2;
  audio.referrerPolicy = 'no-referrer';

  // Synphaera Radio (Space Music) from SomaFM (commented out):
  // const STREAM_URL = 'https://ice6.somafm.com/synphaera-128-mp3';
  // const TRACK_METADATA_URL = 'https://somafm.com/songs/synphaera.json';

  // DEF CON Radio, http://somafm.com/defcon.pls
  const STREAM_URL = 'https://ice6.somafm.com/defcon-128-mp3';
  const TRACK_METADATA_URL = 'https://somafm.com/songs/defcon.json';
  let pollTimer = null;
  let isFetchingTrack = false;

  async function fetchTrackInfo() {
    if (isFetchingTrack) return;
    isFetchingTrack = true;
    try {
      const res = await fetch(TRACK_METADATA_URL, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.songs && data.songs.length > 0) {
        const currentSong = data.songs[0];
        const title = currentSong.title ? currentSong.title.trim() : '';
        const artist = currentSong.artist ? currentSong.artist.trim() : '';
        const fullTrack = artist && title ? `${artist} — ${title}` : (title || artist);
        if (fullTrack && trackText) {
          if (trackText.textContent !== fullTrack) {
            trackText.textContent = fullTrack;
            // Re-announce the same track on later changes (music tracks repeat)
            if (trackInfo) {
              trackInfo.setAttribute('aria-live', 'off');
              requestAnimationFrame(() => trackInfo.setAttribute('aria-live', 'polite'));
            }
          }
          if (trackInfo) {
            trackInfo.classList.add('visible');
          }
        }
      }
    } catch (err) {
      console.warn('Could not fetch track metadata:', err);
    } finally {
      isFetchingTrack = false;
    }
  }

  function startTrackPolling() {
    if (!document.hidden) fetchTrackInfo();
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (!document.hidden && isPlayingState) fetchTrackInfo();
    }, 15000);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isPlayingState) fetchTrackInfo();
  });

  function stopTrackPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (trackInfo) {
      trackInfo.classList.remove('visible');
    }
  }

  function playStream() {
    if (!audio.getAttribute('src')) {
      audio.src = STREAM_URL;
      audio.load();
    }
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          playBtn.classList.add('playing');
          playIcon.textContent = '❚❚';
          setPlayButtonState(true);
          startTrackPolling();
        })
        .catch((err) => {
          // Autoplay blocked by browser policy until user gesture
          console.warn('Autoplay blocked, awaiting user click:', err);
          playBtn.classList.remove('playing');
          playIcon.textContent = '▶';
          setPlayButtonState(false);
          stopTrackPolling();
        });
    }
  }

  function pauseStream() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    playBtn.classList.remove('playing');
    playIcon.textContent = '▶';
    setPlayButtonState(false);
    stopTrackPolling();
  }

  // Keep the button's accessible name and pressed state in sync with playback
  let isPlayingState = false;

  function setPlayButtonState(isPlaying) {
    isPlayingState = isPlaying;
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute('aria-label', t(isPlaying ? 'radio.pause' : 'radio.play'));
  }

  // Label the control on load, and relabel it on a language switch without ever
  // interrupting playback.
  setPlayButtonState(false);
  if (i18n) i18n.onChange(() => setPlayButtonState(isPlayingState));

  // Toggle button click
  playBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (audio.paused || !audio.getAttribute('src')) {
      playStream();
    } else {
      pauseStream();
    }
  });
}

/**
 * Mobile browsers require a user gesture before entering fullscreen.
 * The first tap enables fullscreen; later portrait/landscape rotations
 * are handled by the browser automatically.
 */
function initMobileFullscreen() {
  const isTouchPhone = window.matchMedia('(pointer: coarse)').matches;
  const fullscreenRoot = document.documentElement;
  const canRequestFullscreen = typeof fullscreenRoot.requestFullscreen === 'function';

  if (!isTouchPhone || !canRequestFullscreen) return;

  let requested = false;

  async function enterFullscreen() {
    if (requested || document.fullscreenElement) return;
    requested = true;

    try {
      await fullscreenRoot.requestFullscreen({ navigationUI: 'hide' });

      if (screen.orientation?.lock && screen.orientation.type.startsWith('landscape')) {
        try {
          await screen.orientation.lock('landscape');
        } catch (err) {
          console.warn('Landscape lock unavailable:', err);
        }
      }
    } catch (err) {
      console.warn('Fullscreen unavailable:', err);
    }
  }

  document.addEventListener('pointerdown', enterFullscreen, { once: true, passive: true });

  window.addEventListener('orientationchange', async () => {
    if (!document.fullscreenElement || !screen.orientation?.lock) return;

    if (window.matchMedia('(orientation: landscape)').matches) {
      try {
        await screen.orientation.lock('landscape');
      } catch (err) {
        console.warn('Landscape lock unavailable:', err);
      }
    }
  });
}

function initNowPanel() {
  const nowBtn = document.getElementById('nowBtn');
  const nowDialog = document.getElementById('nowDialog');
  const nowCloseBtn = document.getElementById('nowCloseBtn');
  const nowMaxBtn = document.getElementById('nowMaxBtn');
  const typedCommand = document.getElementById('typedCommand');
  const terminalOutput = document.getElementById('terminalOutput');
  const terminalIdlePrompt = document.getElementById('terminalIdlePrompt');

  if (!nowBtn || !nowDialog || !nowCloseBtn || !nowMaxBtn || !typedCommand || !terminalOutput) return;

  function escapeHtml(value) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function inlineMarkdown(value) {
    let output = escapeHtml(value);
    output = output.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" class="terminal-link" target="_blank" rel="noopener noreferrer">$1</a>');
    output = output.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return output;
  }

  function renderMarkdown(markdown) {
    const lines = markdown.replace(/\r/g, '').split('\n');
    let html = '';
    let listOpen = false;

    const closeList = () => {
      if (listOpen) {
        html += '</ul>';
        listOpen = false;
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        closeList();
        const level = heading[1].length;
        html += level === 1
          ? `<div class="now-heading"># ${inlineMarkdown(heading[2])}</div>`
          : `<div class="now-heading">${'#'.repeat(level)} ${inlineMarkdown(heading[2])}</div>`;
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        if (!listOpen) {
          html += '<ul class="now-list">';
          listOpen = true;
        }
        html += `<li>${inlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}</li>`;
        continue;
      }

      closeList();
      html += `<p>${inlineMarkdown(trimmed)}</p>`;
    }

    closeList();
    return html;
  }

  // English is the source of truth; now.es.md is the hand-maintained counterpart.
  const NOW_CONTENT = { en: 'now.md', es: 'now.es.md' };

  function contentLocale() {
    return i18n && i18n.getLocale() === 'es' ? 'es' : 'en';
  }

  // Each load gets a sequence number, so a slow response from an older request
  // can never overwrite the newest locale's content.
  let loadSequence = 0;
  const markdownCache = new Map();

  async function fetchMarkdown(file, { bypassCache = false } = {}) {
    if (!bypassCache && markdownCache.has(file)) {
      return markdownCache.get(file);
    }
    const response = await fetch(file, bypassCache ? { cache: 'no-store' } : {});
    if (!response.ok) throw new Error(`HTTP ${response.status} (${response.statusText})`);
    const text = await response.text();
    markdownCache.set(file, text);
    return text;
  }

  function renderLoadFailure(message, file) {
    const attemptedAt = new Date().toLocaleTimeString(i18n ? i18n.formatTag() : undefined);
    // Distinguish connection failures (host offline/DNS/proxy) from real 404s.
    const isOffline = /net::(ERR_|ENOT|ECONN)|Failed to fetch|HTTP 0|TypeError|NetworkError/i.test(message);
    const suggestion = isOffline ? ` ${t('now.offline')}` : '';
    terminalOutput.innerHTML =
      `<p><strong>${escapeHtml(t('now.errorTitle', { file }))}</strong> ` +
      `${escapeHtml(t('now.errorReason'))} <code>${escapeHtml(message)}</code>.${suggestion}` +
      `<br>${escapeHtml(t('now.attemptedAt', { time: attemptedAt }))}</p>` +
      `<p>${escapeHtml(t('now.retry'))} <button type="button" class="terminal-link" id="retryNowBtn">${escapeHtml(t('now.retryAction'))}</button></p>`;
    const retry = document.getElementById('retryNowBtn');
    if (retry) retry.addEventListener('click', () => loadNowMarkdown({ bypassCache: true }), { once: true });
  }

  // A file can be missing (never translated yet) or unreachable; either way the
  // English page is the usable fallback, so only "everything is down" errors.
  function isMissingFile(message) {
    return /HTTP (404|410|500|50[123])/i.test(message);
  }

  function renderEnglishFallback() {
    terminalOutput.innerHTML =
      `<p class="terminal-notice" role="note">${escapeHtml(t('now.fallbackNotice'))}</p>` +
      `<div class="now-content-en" lang="en"></div>`;
    return terminalOutput.querySelector('.now-content-en');
  }

  // Load the chosen locale's Markdown. Content that is not in the active locale
  // is wrapped and marked lang="en" and a one-line notice announces the fallback.
  async function loadNowMarkdown(opts = {}) {
    const sequence = ++loadSequence;
    const locale = contentLocale();
    const file = NOW_CONTENT[locale];
    terminalOutput.setAttribute('aria-live', 'polite'); // announce whatever we render

    try {
      const markdown = await fetchMarkdown(file, opts);
      if (sequence !== loadSequence) return; // a newer request already won
      terminalOutput.innerHTML = renderMarkdown(markdown);
      return;
    } catch (err) {
      console.warn(err);
      if (sequence !== loadSequence) return;

      const message = err && err.message ? err.message : t('now.unknownError');
      if (locale === 'en') {
        renderLoadFailure(message, file);
        return;
      }

      // Spanish content is missing or failed: keep the dialog useful by showing
      // English, announced once and labelled lang="en" for screen readers.
      if (isMissingFile(message)) {
        const host = renderEnglishFallback();
        if (!host) return;
        try {
          const markdown = await fetchMarkdown(NOW_CONTENT.en);
          if (sequence !== loadSequence) return;
          host.innerHTML = renderMarkdown(markdown);
        } catch (fallbackErr) {
          console.warn(fallbackErr);
          if (sequence !== loadSequence) return;
          renderLoadFailure(message, file);
        }
        return;
      }

      try {
        const markdown = await fetchMarkdown(NOW_CONTENT.en);
        if (sequence !== loadSequence) return;
        const host = renderEnglishFallback();
        if (host) host.innerHTML = renderMarkdown(markdown);
      } catch (fallbackErr) {
        console.warn(fallbackErr);
        if (sequence !== loadSequence) return;
        renderLoadFailure(message, file);
      }
    }
  }

  let bootTimer = null;

  // The simulated command mirrors whichever file the current locale displays.
  function currentCommand() {
    return `cat ${NOW_CONTENT[contentLocale()]}`;
  }

  function updateDialogDescription() {
    const desc = document.getElementById('nowDialogDesc');
    if (desc) desc.textContent = t('now.desc', { command: currentCommand() });
  }

  function runBootSequence() {
    const command = currentCommand();
    let index = 0;
    typedCommand.textContent = '';
    terminalOutput.hidden = true;
    terminalIdlePrompt.hidden = true;
    if (bootTimer) clearTimeout(bootTimer);

    function typeNext() {
      if (index < command.length) {
        typedCommand.textContent += command.charAt(index);
        index += 1;
        bootTimer = setTimeout(typeNext, 65);
      } else {
        bootTimer = setTimeout(() => {
          terminalOutput.hidden = false;
          terminalIdlePrompt.hidden = false;
        }, 250);
      }
    }

    typeNext();
  }

  nowBtn.addEventListener('click', () => {
    // Toggle: clicking Now while its own dialog is open just closes it.
    if (nowDialog.open) {
      closeNowDialog();
      return;
    }
    nowBtn.setAttribute('aria-expanded', 'true');
    updateDialogDescription();
    // Open immediately so the simulated typing runs while Markdown loads in parallel.
    if (typeof nowDialog.showModal === 'function') nowDialog.showModal();
    else nowDialog.setAttribute('open', '');
    runBootSequence();
    loadNowMarkdown();
  });

  // "./chat" in the ls -la nav opens the chat with the exact same behavior
  // as the footer "Let's talk" button — and closes this window first so the
  // now terminal does not sit behind the chat.
  document.getElementById('nowChatLink').addEventListener('click', (event) => {
    event.preventDefault();
    closeWithoutFocusReturn(nowDialog, nowBtn);
    document.getElementById('talkBtn').click();
  });

  // Keep the dialog coherent when the language changes while it is open: the
  // description and the displayed Markdown both follow the new locale.
  if (i18n) {
    i18n.onChange(() => {
      updateDialogDescription();
      if (nowDialog.open) loadNowMarkdown();
    });
  }

  function stopBootSequence() {
    if (bootTimer) {
      clearTimeout(bootTimer);
      bootTimer = null;
    }
  }

  function closeNowDialog() {
    stopBootSequence();
    if (typeof nowDialog.close === 'function') nowDialog.close();
    else nowDialog.removeAttribute('open');
    nowBtn.setAttribute('aria-expanded', 'false');
    if (!suppressFocusReturn) nowBtn.focus();
  }

  // Keep aria-expanded accurate and cancel pending typing timers when dismissed via Esc
  nowDialog.addEventListener('close', () => {
    stopBootSequence();
    nowBtn.setAttribute('aria-expanded', 'false');
  });

  nowCloseBtn.addEventListener('click', closeNowDialog);
  nowMaxBtn.addEventListener('click', closeNowDialog);

  // Outside click closes, unless it landed on the footer over Let's talk:
  // then this window closes and the chat opens instead of nothing happening.
  nowDialog.addEventListener('click', (event) => {
    if (!isBackdropClick(nowDialog, event)) return;
    if (insideRect(event, document.getElementById('talkBtn'))) {
      closeWithoutFocusReturn(nowDialog, nowBtn);
      document.getElementById('talkBtn').click();
    } else {
      closeNowDialog();
    }
  });
}


function initIrcPanel() {
  // Local dev serves the page from localhost, where the API also runs on :3000.
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const API_URL = isLocal ? 'http://localhost:3000' : 'https://defcon-chat-api.onrender.com';

  const ircBtn = document.getElementById('talkBtn');
  const ircDialog = document.getElementById('ircDialog');
  const ircCloseBtn = document.getElementById('ircCloseBtn');
  const ircMaxBtn = document.getElementById('ircMaxBtn');
  const ircAuthForm = document.getElementById('ircAuthForm');
  const ircTokenInput = document.getElementById('ircTokenInput');
  const ircAuthError = document.getElementById('ircAuthError');
  const ircEmailInput = document.getElementById('ircEmailInput');
  const ircSendTokenBtn = document.getElementById('ircSendTokenBtn');
  const ircConnectBtn = document.getElementById('ircConnectBtn');
  const ircAuthStatus = document.getElementById('ircAuthStatus');
  const ircRoom = document.getElementById('ircRoom');
  const ircStatusText = document.getElementById('ircStatusText');
  const ircWipeBtn = document.getElementById('ircWipeBtn');
  const ircLogoutBtn = document.getElementById('ircLogoutBtn');
  const ircAdminBar = document.getElementById('ircAdminBar');
  const ircGenTokenForm = document.getElementById('ircGenTokenForm');
  const ircNewNickInput = document.getElementById('ircNewNickInput');
  const ircGeneratedToken = document.getElementById('ircGeneratedToken');
  const ircTokenList = document.getElementById('ircTokenList');
  const ircUsersToggle = document.getElementById('ircUsersToggle');
  const ircLog = document.getElementById('ircLog');
  const ircSendForm = document.getElementById('ircSendForm');
  const ircUserPrompt = document.getElementById('ircUserPrompt');
  const ircMsgInput = document.getElementById('ircMsgInput');

  if (!ircBtn || !ircDialog) return;

  let currentToken = localStorage.getItem('dc_irc_token') || '';
  let pollTimer = null;
  let syncInFlight = false;
  let syncQueued = false;
  let syncAbortController = null;
  let lastLogHtml = null;
  let lastUsersHtml = null;
  // Client-side-only status lines (e.g. "slow down"); never stored server-side.
  // syncIrc() rebuilds the whole log with innerHTML right after a send, so they
  // are kept here and re-appended - otherwise a send error would appear and
  // vanish before anyone could read it.
  let systemLines = [];
  // Room MOTD from the API (motd in GET /messages): rendered as the first line
  // of the log on every rebuild, so the topic survives poll-driven innerHTML
  // refreshes. null while logged out or when the server has no topic.
  let motdLine = null;
  // nick -> token for the connected-users panel (in-memory only; the DOM
  // renders a masked form, see maskToken()).
  let activeUserTokens = new Map();

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // The revoke button must not carry the raw token: the rendered DOM is
  // visible to anyone at the keyboard. Look the token up by nick instead.
  function maskToken(tok) {
    const s = String(tok);
    return s.length <= 8 ? `${s.slice(0, 2)}…${s.slice(-2)}` : `${s.slice(0, 4)}…${s.slice(-4)}`;
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    syncQueued = false;
    if (syncAbortController) {
      syncAbortController.abort();
      syncAbortController = null;
    }
  }

  function setLockedUI(errorMsg = '') {
    stopPolling();
    systemLines = []; // a new session must not inherit the last one's errors
    motdLine = null;
    lastLogHtml = null;
    lastUsersHtml = null;
    ircRoom.hidden = true;
    ircAdminBar.hidden = true;
    // collapse the users list again for the next session
    ircTokenList.hidden = true;
    ircUsersToggle.setAttribute('aria-expanded', 'false');
    ircUsersToggle.textContent = '[+] 0 users';
    activeUserTokens = new Map();
    ircWipeBtn.hidden = true;
    ircLogoutBtn.hidden = true;
    ircAuthForm.hidden = false;
    ircStatusText.textContent = '[locked]';
    ircAuthStatus.hidden = true;
    if (errorMsg) {
      ircAuthError.textContent = errorMsg;
      ircAuthError.hidden = false;
    } else {
      ircAuthError.hidden = true;
    }
  }

  // Render Free sleeps after ~15 min idle: the first request wakes the
  // instance (several seconds) or fails while it boots. Blink [connect] and
  // announce the wait so a click never looks dead while the server comes
  // online. `opts.connecting` marks an explicit connect attempt so failures
  // can tell "server waking up" apart from "bad token".
  function setConnecting(on) {
    ircConnectBtn.classList.toggle('is-connecting', on);
    ircConnectBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    // Deliberately not disabled: toggling disabled drops keyboard focus off
    // the button, and Enter could then no longer resubmit the form after a
    // cold start. The `connecting` flag is what blocks double submits.
    if (on) {
      ircAuthError.hidden = true;
      ircAuthStatus.textContent = 'Connecting... the server may be waking up.';
      ircAuthStatus.hidden = false;
    } else if (!ircAuthStatus.hidden) {
      ircAuthStatus.hidden = true;
      ircAuthStatus.textContent = '';
    }
  }

  async function syncIrc(opts = {}) {
    if (!currentToken) return false;
    if (syncInFlight) {
      if (!opts.connecting) syncQueued = true;
      return false;
    }
    syncInFlight = true;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    syncAbortController = controller;
    if (opts.connecting) ircStatusText.textContent = '[connecting]';
    try {
      const res = await fetch(`${API_URL}/messages`, {
        headers: { 'x-token': currentToken },
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('dc_irc_token');
          currentToken = '';
          setLockedUI('Access denied: invalid or revoked token.');
        } else {
          // A cold start (502/503 from Render's proxy) is not an auth
          // failure: keep the stored token and say the server is still up.
          ircStatusText.textContent = '[connecting]';
          if (!ircAuthForm.hidden) {
            ircAuthError.textContent = 'Server is waking up - try again in a few seconds.';
            ircAuthError.hidden = false;
          }
        }
        return false;
      }

      const data = await res.json();
      motdLine = data.motd && typeof data.motd.text === 'string' && data.motd.text
        ? { nick: String(data.motd.nick || 'gobot'), time: String(data.motd.time || ''), text: data.motd.text }
        : null;
      ircAuthForm.hidden = true;
      ircAuthError.hidden = true;
      ircRoom.hidden = false;
      ircLogoutBtn.hidden = false;
      ircStatusText.textContent = '[connected]';
      // Local part only: nicks are stored as user@defcon.lat, but the prompt
      // reads like a plain shell user: betthis45$
      ircUserPrompt.textContent = `${data.me.split('@')[0]}$`;

      const admin = Boolean(data.isAdmin);
      ircWipeBtn.hidden = !admin;
      ircAdminBar.hidden = !admin;

      if (admin && Array.isArray(data.activeUsers)) {
        // Map nick -> token so the chip button can reference the token without
        // rendering it (nicks are unique: login rejects duplicates).
        activeUserTokens = new Map(data.activeUsers.map((u) => [u.nick, u.token]));
        const usersHtml = data.activeUsers
          .map(
            (u) =>
              `<span class="irc-token-chip">${escapeHtml(u.nick)} ` +
              `<button type="button" class="irc-inline-btn irc-danger-btn" data-revoke-nick="${escapeHtml(u.nick)}" title="${escapeHtml(maskToken(u.token))}" aria-label="Revoke token for ${escapeHtml(u.nick)}">[×]</button></span>`
          )
          .join('');
        if (usersHtml !== lastUsersHtml) {
          lastUsersHtml = usersHtml;
          ircTokenList.innerHTML = usersHtml;
          const n = data.activeUsers.length;
          ircUsersToggle.textContent =
            `${ircTokenList.hidden ? '[+]' : '[-]'} ${n} user${n === 1 ? '' : 's'}`;
        }
      }

      // Same shape as every other log entry: [hh:mm]<nick> text. motdLine is
      // null when the room has no topic (gist unavailable or cleared): guard
      // before touching .time, otherwise the whole render dies.
      const motdTime = motdLine && motdLine.time ? `[${escapeHtml(motdLine.time)}]` : '';
      const motdHtml = motdLine
        ? `<div class="irc-motd">${motdTime}&lt;${escapeHtml(motdLine.nick)}&gt; [motd] ${escapeHtml(motdLine.text)}</div>`
        : '';
      const logHtml = motdHtml + (data.messages || [])
        .map((m) => {
          const nickClass = m.isAdmin ? 'irc-msg-nick is-admin' : 'irc-msg-nick';
          const delBtn = admin
            ? `<button type="button" class="irc-inline-btn irc-danger-btn" data-del-msg="${escapeHtml(m.id)}" aria-label="Delete message from ${escapeHtml(m.nick)}">[×]</button>`
            : '';
          // Admin-only [×] leads the line, tight: [×][00:49]<nick> text
          return (
            `<div>${delBtn}<span class="irc-msg-time">[${escapeHtml(m.time)}]</span>` +
            `<span class="${nickClass}">&lt;${escapeHtml(m.nick.split('@')[0])}&gt;</span> ` +
            `${escapeHtml(m.text)}</div>`
          );
        })
        .join('');

      if (logHtml !== lastLogHtml) {
        const wasAtBottom = ircLog.scrollHeight - ircLog.scrollTop <= ircLog.clientHeight + 40;
        lastLogHtml = logHtml;
        ircLog.innerHTML = logHtml;
        if (wasAtBottom) ircLog.scrollTop = ircLog.scrollHeight;
        renderSystemLines();
      }
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
      ircStatusText.textContent = '[offline]';
      if (!ircAuthForm.hidden) {
        ircAuthError.textContent = 'Cannot reach the server - it may still be waking up. Try again in a few seconds.';
        ircAuthError.hidden = false;
      }
      return false;
    } finally {
      if (syncAbortController === controller) syncAbortController = null;
      syncInFlight = false;
      if (syncQueued && ircDialog.open && currentToken && !document.hidden) {
        syncQueued = false;
        syncIrc();
      }
    }
  }

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(() => {
      if (ircDialog.open && currentToken && !document.hidden) syncIrc();
    }, 3000);
  }

  // Standard for REST polling: poll while visible, stop while hidden. With
  // several tabs open, only the visible one should hit the API - background
  // tabs used to poll too, which turned 3s into a request every ~750ms and
  // buried the Render logs. On return, catch up with one immediate sync.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !ircDialog.open || !currentToken) return;
    syncIrc();
  });

  ircBtn.addEventListener('click', async () => {
    // Toggle: clicking Let's talk while the chat is open just closes it.
    if (ircDialog.open) {
      closeIrcDialog();
      return;
    }
    ircBtn.setAttribute('aria-expanded', 'true');
    if (typeof ircDialog.showModal === 'function') ircDialog.showModal();
    else ircDialog.setAttribute('open', '');

    if (currentToken) {
      const ok = await syncIrc({ connecting: true });
      if (ok) startPolling();
    } else {
      setLockedUI();
      ircTokenInput.focus();
    }
  });

  function closeIrcDialog() {
    stopPolling();
    if (typeof ircDialog.close === 'function') ircDialog.close();
    else ircDialog.removeAttribute('open');
    ircBtn.setAttribute('aria-expanded', 'false');
    if (!suppressFocusReturn) ircBtn.focus();
  }

  ircDialog.addEventListener('close', () => {
    stopPolling();
    ircBtn.setAttribute('aria-expanded', 'false');
  });

  ircCloseBtn.addEventListener('click', closeIrcDialog);
  ircMaxBtn.addEventListener('click', closeIrcDialog);

  // Outside click closes, unless it landed on the footer over Now: then the
  // chat closes and the now terminal opens instead of nothing happening.
  ircDialog.addEventListener('click', (event) => {
    if (!isBackdropClick(ircDialog, event)) return;
    if (insideRect(event, document.getElementById('nowBtn'))) {
      closeWithoutFocusReturn(ircDialog, ircBtn);
      document.getElementById('nowBtn').click();
    } else {
      closeIrcDialog();
    }
  });

  let connecting = false;

  ircAuthForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = ircTokenInput.value.trim();
    if (!val || connecting) return;
    connecting = true;
    currentToken = val;
    localStorage.setItem('dc_irc_token', currentToken);
    ircTokenInput.value = '';
    setConnecting(true);
    try {
      const ok = await syncIrc({ connecting: true });
      if (ok) {
        startPolling();
        ircMsgInput.focus();
      }
    } finally {
      setConnecting(false);
      connecting = false;
    }
  });

  // No token yet? Ask for an email; the API mails a fresh token to it.
  ircSendTokenBtn.addEventListener('click', async () => {
    ircAuthError.hidden = true;
    ircAuthStatus.hidden = true;
    const email = ircEmailInput.value.trim();
    if (!email) {
      ircAuthError.textContent = 'Enter your email address first.';
      ircAuthError.hidden = false;
      ircEmailInput.focus();
      return;
    }
    ircSendTokenBtn.disabled = true;
    // Same cold start as [connect]: blink while the invite request is in
    // flight so the click never looks dead.
    ircSendTokenBtn.classList.add('is-connecting');
    ircSendTokenBtn.setAttribute('aria-busy', 'true');
    try {
      const lang = i18n ? i18n.getLocale() : 'en';
      const res = await fetch(`${API_URL}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const wait = data.retryAfterSeconds ? ` (about ${Math.ceil(data.retryAfterSeconds / 60)} min)` : '';
        ircAuthError.textContent = (data.error || 'Could not send the email - try again later.') + wait;
        ircAuthError.hidden = false;
      } else {
        ircAuthStatus.textContent = 'Token sent to your email. Check your inbox (and spam).';
        ircAuthStatus.hidden = false;
        ircEmailInput.value = '';
        ircTokenInput.focus();
      }
    } catch (err) {
      console.error('invite failed:', err);
      ircAuthError.textContent = 'Network error - try again later.';
      ircAuthError.hidden = false;
    } finally {
      ircSendTokenBtn.disabled = false;
      ircSendTokenBtn.classList.remove('is-connecting');
      ircSendTokenBtn.setAttribute('aria-busy', 'false');
    }
  });

  ircLogoutBtn.addEventListener('click', () => {
    localStorage.removeItem('dc_irc_token');
    currentToken = '';
    setLockedUI();
    ircTokenInput.focus();
  });

  function renderSystemLines() {
    for (const existing of ircLog.querySelectorAll('.irc-system-line')) {
      existing.remove();
    }
    for (const text of systemLines) {
      const line = document.createElement('div');
      line.className = 'irc-system-line';
      line.setAttribute('role', 'status');
      line.textContent = '! ' + text;
      ircLog.appendChild(line);
    }
  }

  function appendSystemLine(text) {
    systemLines.push(text);
    if (systemLines.length > 3) systemLines.shift();
    renderSystemLines();
    ircLog.scrollTop = ircLog.scrollHeight;
  }

  ircSendForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ircMsgInput.value.trim();
    if (!text || !currentToken) return;
    ircMsgInput.value = '';
    try {
      const res = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-token': currentToken },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        systemLines = []; // a message that landed clears the stale errors
      } else {
        const data = await res.json().catch(() => ({}));
        const fallback = res.status === 429 ? 'Slow down - too many messages.' : 'Message could not be sent.';
        appendSystemLine(data.error || fallback);
      }
    } catch (err) {
      console.error('send failed:', err);
      appendSystemLine('Network error - message not sent.');
    }
    syncIrc();
  });

  ircGenTokenForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nick = ircNewNickInput.value.trim() || 'guest';
    const res = await fetch(`${API_URL}/admin/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-token': currentToken },
      body: JSON.stringify({ nick }),
    });
    if (!res.ok) return;
    const data = await res.json().catch(() => ({}));
    if (data.token) {
      ircGeneratedToken.textContent = `${data.nick}: ${data.token}`;
      ircNewNickInput.value = '';
      syncIrc();
    }
  });

  ircUsersToggle.addEventListener('click', () => {
    const collapsed = ircTokenList.hidden;
    ircTokenList.hidden = !collapsed;
    ircUsersToggle.setAttribute('aria-expanded', String(collapsed));
    const n = ircTokenList.querySelectorAll('.irc-token-chip').length;
    ircUsersToggle.textContent =
      `${collapsed ? '[-]' : '[+]'} ${n} user${n === 1 ? '' : 's'}`;
  });

  ircTokenList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-revoke-nick]');
    if (!btn) return;
    const nick = btn.getAttribute('data-revoke-nick');
    const tok = activeUserTokens.get(nick);
    if (!tok) return;
    await fetch(`${API_URL}/admin/tokens/${encodeURIComponent(tok)}`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    syncIrc();
  });

  ircLog.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-msg]');
    if (!btn) return;
    const id = btn.getAttribute('data-del-msg');
    await fetch(`${API_URL}/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    syncIrc();
  });

  ircWipeBtn.addEventListener('click', async () => {
    await fetch(`${API_URL}/admin/messages`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    syncIrc();
  });
}
