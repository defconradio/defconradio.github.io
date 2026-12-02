/**
 * DEF CON Radio - Main Script
 * Minimal: Top-Right Radio Live Stream Controller with Live Track Ticker
 */

document.addEventListener('DOMContentLoaded', () => {
  initRadioPlayer();
  initMobileFullscreen();
});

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

  async function fetchTrackInfo() {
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
          }
          if (trackInfo) {
            trackInfo.classList.add('visible');
          }
        }
      }
    } catch (err) {
      console.warn('Could not fetch track metadata:', err);
    }
  }

  function startTrackPolling() {
    fetchTrackInfo();
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(fetchTrackInfo, 15000);
  }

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
          startTrackPolling();
        })
        .catch((err) => {
          // Autoplay blocked by browser policy until user gesture
          console.warn('Autoplay blocked, awaiting user click:', err);
          playBtn.classList.remove('playing');
          playIcon.textContent = '▶';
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
    stopTrackPolling();
  }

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

  document.addEventListener('pointerdown', enterFullscreen, { once: true });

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

document.addEventListener('DOMContentLoaded', () => {
  initNowPanel();
});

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

  async function loadNowMarkdown() {
    try {
      const response = await fetch('now.md', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Could not load now.md (${response.status})`);
      terminalOutput.innerHTML = renderMarkdown(await response.text());
    } catch (err) {
      console.warn(err);
      terminalOutput.textContent = 'Could not load now.md.';
    }
  }

  let bootTimer = null;

  function runBootSequence() {
    const command = 'cat now.md';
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

  nowBtn.addEventListener('click', async () => {
    await loadNowMarkdown();
    if (typeof nowDialog.showModal === 'function') nowDialog.showModal();
    else nowDialog.setAttribute('open', '');
    runBootSequence();
  });

  function closeNowDialog() {
    if (typeof nowDialog.close === 'function') nowDialog.close();
    else nowDialog.removeAttribute('open');
  }

  nowCloseBtn.addEventListener('click', closeNowDialog);
  nowMaxBtn.addEventListener('click', closeNowDialog);

  nowDialog.addEventListener('click', (event) => {
    const rect = nowDialog.getBoundingClientRect();
    if (event.target === nowDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) {
      closeNowDialog();
    }
  });
}
