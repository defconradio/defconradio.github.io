import {
  STALL_GRACE_MS,
  STREAM_URLS,
  applyTrackFailure,
  applyTrackSuccess,
  computeReconnectDelay,
  computeNextPollDelay,
  createTickerState,
  nextStreamIndex,
} from './state.js';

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
  let wantsToPlay = false;
  let pollTimer = null;
  let recoveryTimer = null;
  let stallTimer = null;
  let isFetchingTrack = false;
  let streamIndex = 0;
  let retryAttempt = 0;

  function clearPollTimer() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  function clearRecoveryTimers() {
    if (recoveryTimer !== null) {
      clearTimeout(recoveryTimer);
      recoveryTimer = null;
    }
    if (stallTimer !== null) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  }

  function retryStream(reason) {
    if (!wantsToPlay || recoveryTimer !== null) return;
    if (stallTimer !== null) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
    streamIndex = nextStreamIndex(streamIndex);
    const delayMs = computeReconnectDelay(retryAttempt);
    retryAttempt += 1;
    console.warn(`Radio stream ${reason}; retrying ${STREAM_URLS[streamIndex]} in ${delayMs}ms`);
    recoveryTimer = setTimeout(() => {
      recoveryTimer = null;
      connectStream();
    }, delayMs);
  }

  function startStallTimer() {
    if (!wantsToPlay || stallTimer !== null || recoveryTimer !== null) return;
    stallTimer = setTimeout(() => {
      stallTimer = null;
      if (wantsToPlay && !audio.paused && audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
        retryStream('stalled without recoverable buffered data');
      }
    }, STALL_GRACE_MS);
  }

  function markPlaying() {
    clearRecoveryTimers();
    retryAttempt = 0;
    if (isPlayingState) return;
    playBtn.classList.add('playing');
    playIcon.textContent = '\u275A\u275A';
    setPlayButtonState(true);
    startTrackPolling();
  }

  function markStopped() {
    playBtn.classList.remove('playing');
    playIcon.textContent = '\u25B6';
    setPlayButtonState(false);
    stopTrackPolling();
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

  function connectStream() {
    if (!wantsToPlay) return;
    clearTimeout(recoveryTimer);
    recoveryTimer = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.src = STREAM_URLS[streamIndex];
    audio.load();
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(markPlaying)
        .catch((err) => {
          if (err && err.name === 'NotAllowedError') {
            console.warn('Autoplay blocked, awaiting user click:', err);
            wantsToPlay = false;
            markStopped();
            return;
          }
          retryStream(err && err.message ? err.message : 'play failed');
        });
    }
  }

  function playStream() {
    wantsToPlay = true;
    connectStream();
  }

  function pauseStream() {
    wantsToPlay = false;
    clearRecoveryTimers();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    markStopped();
  }

  audio.addEventListener('playing', () => {
    if (wantsToPlay) markPlaying();
  });
  audio.addEventListener('waiting', startStallTimer);
  audio.addEventListener('stalled', startStallTimer);
  audio.addEventListener('canplay', () => {
    if (stallTimer !== null) {
      clearTimeout(stallTimer);
      stallTimer = null;
    }
  });
  audio.addEventListener('error', () => retryStream('reported a media error'));
  audio.addEventListener('ended', () => retryStream('ended unexpectedly'));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearPollTimer();
      return;
    }
    if (!wantsToPlay) return;
    if (audio.error || audio.paused || audio.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      retryStream('needs reconnect after returning to the tab');
    } else if (isPlayingState) {
      tickerState = { ...tickerState, failures: 0 };
      void fetchTrackInfo();
    }
  });

  window.addEventListener('online', () => {
    if (wantsToPlay && (audio.error || audio.paused || audio.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) {
      if (recoveryTimer !== null) {
        clearTimeout(recoveryTimer);
        recoveryTimer = null;
      }
      retryAttempt = 0;
      connectStream();
    }
  });

  setPlayButtonState(false);
  i18n.onChange(() => setPlayButtonState(isPlayingState));

  playBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!wantsToPlay) {
      playStream();
    } else {
      pauseStream();
    }
  });
}
