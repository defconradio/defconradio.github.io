import {
  applyTrackFailure,
  applyTrackSuccess,
  computeNextPollDelay,
  createTickerState,
} from './state.js';

const STREAM_URL = 'https://ice6.somafm.com/defcon-128-mp3';
const TRACK_METADATA_URL = 'https://somafm.com/songs/defcon.json';

/**
 * Live radio stream controller and metadata ticker.
 * Uses visibility-aware scheduled polling with exponential backoff on errors.
 */
export function initTicker({ i18n }) {
  const audio = document.getElementById('radioAudio');
  const playBtn = document.getElementById('radioPlayBtn');
  const playIcon = document.getElementById('radioPlayIcon');
  const trackInfo = document.getElementById('radioTrackInfo');
  const trackText = document.getElementById('radioTrackText');

  if (!audio || !playBtn || !playIcon) return;

  audio.volume = 0.2;
  audio.referrerPolicy = 'no-referrer';

  let tickerState = createTickerState();
  let isPlayingState = false;
  let pollTimer = null;
  let isFetchingTrack = false;

  function clearPollTimer() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  function scheduleNextPoll(delayMs) {
    clearPollTimer();
    if (!isPlayingState || document.hidden) return;
    pollTimer = setTimeout(() => {
      if (!document.hidden && isPlayingState) {
        void fetchTrackInfo();
      }
    }, delayMs);
  }

  function renderTrack(track, changed) {
    if (!track || !trackText) return;
    if (changed || trackText.textContent !== track) {
      trackText.textContent = track;
      // Re-announce when tracks repeat or switch after being muted.
      if (trackInfo) {
        trackInfo.setAttribute('aria-live', 'off');
        requestAnimationFrame(() => trackInfo.setAttribute('aria-live', 'polite'));
      }
    }
    if (trackInfo) {
      trackInfo.classList.add('visible');
    }
  }

  async function fetchTrackInfo() {
    if (isFetchingTrack || !isPlayingState) return;
    isFetchingTrack = true;
    let nextDelay = computeNextPollDelay(tickerState.failures);
    try {
      const res = await fetch(TRACK_METADATA_URL, { cache: 'no-store' });
      if (!res.ok) {
        const result = applyTrackFailure(tickerState);
        tickerState = result.state;
        nextDelay = result.delayMs;
        return;
      }
      const data = await res.json();
      const result = applyTrackSuccess(tickerState, data);
      tickerState = result.state;
      nextDelay = result.delayMs;
      renderTrack(tickerState.track, result.changed);
    } catch (err) {
      console.warn('Could not fetch track metadata:', err);
      const result = applyTrackFailure(tickerState);
      tickerState = result.state;
      nextDelay = result.delayMs;
    } finally {
      isFetchingTrack = false;
      scheduleNextPoll(nextDelay);
    }
  }

  function startTrackPolling() {
    tickerState = { ...tickerState, failures: 0 };
    if (!document.hidden) {
      void fetchTrackInfo();
    }
  }

  function stopTrackPolling() {
    clearPollTimer();
    tickerState = createTickerState();
    if (trackInfo) {
      trackInfo.classList.remove('visible');
    }
  }

  function setPlayButtonState(isPlaying) {
    isPlayingState = isPlaying;
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute('aria-label', i18n.t(isPlaying ? 'radio.pause' : 'radio.play'));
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
          playIcon.textContent = '\u275A\u275A';
          setPlayButtonState(true);
          startTrackPolling();
        })
        .catch((err) => {
          console.warn('Autoplay blocked, awaiting user click:', err);
          playBtn.classList.remove('playing');
          playIcon.textContent = '\u25B6';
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
    playIcon.textContent = '\u25B6';
    setPlayButtonState(false);
    stopTrackPolling();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearPollTimer();
    } else if (isPlayingState) {
      tickerState = { ...tickerState, failures: 0 };
      void fetchTrackInfo();
    }
  });

  setPlayButtonState(false);
  i18n.onChange(() => setPlayButtonState(isPlayingState));

  playBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (audio.paused || !audio.getAttribute('src')) {
      playStream();
    } else {
      pauseStream();
    }
  });
}
