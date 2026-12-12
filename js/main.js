import { initI18n } from './i18n.js';
import { createDialogCoordinator } from './dialog.js';
import { initMobileFullscreen, initReducedMotion } from './viewport.js';
import { initTicker } from './ticker/index.js';
import { initNowDialog } from './now-dialog/index.js';
import { initIrcDialog } from './irc/index.js';

function boot() {
  initReducedMotion();
  initMobileFullscreen();
  const i18n = initI18n();
  const dialogs = createDialogCoordinator();
  initTicker({ i18n });
  initNowDialog({ i18n, dialogs });
  initIrcDialog({ i18n, dialogs });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
