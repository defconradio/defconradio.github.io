/**
 * Viewport-level lifecycle guards:
 *   - Pause the decorative looping background video and toggle `.is-hidden`
 *     when the user prefers reduced motion, enables Save-Data, or hides the tab.
 *   - Request mobile fullscreen on the first touch gesture when supported.
 *
 * The pixel-art walk scene (#sky / #sea / #bern and walk/walk.html) runs on
 * pure GPU-composited CSS animations with @media (prefers-reduced-motion) and
 * intentionally requires no JS animation loop.
 */

export function initReducedMotion() {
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

export function initMobileFullscreen() {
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
