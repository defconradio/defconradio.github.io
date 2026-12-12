/**
 * DEFCON latam — English/Spanish translation layer (ES module)
 *
 * Text-only DOM updates (textContent / setAttribute); translations never inject markup.
 * Resolution order:
 *   1. explicit ?lang=en|es query parameter (persisted)
 *   2. saved localStorage preference (persisted)
 *   3. first supported browser language tag (session-only)
 *   4. English default
 */

export const DEFAULT_LOCALE = 'en';
export const SUPPORTED_LOCALES = ['en', 'es'];
export const STORAGE_KEY = 'defcon-latam-language';

export const DOCUMENT_TAGS = { en: 'en', es: 'es' };
export const FORMAT_TAGS = { en: 'en', es: 'es-419' };

export const MESSAGES = {
  en: {
    'page.skipLink': 'Skip to main content',
    'radio.regionLabel': 'Live radio player',
    'radio.nowPlaying': 'Now playing',
    'radio.buttonText': 'Radio',
    'radio.play': 'Play DEF CON Radio live stream',
    'radio.pause': 'Pause DEF CON Radio live stream',
    'wip.tag': '\u{1F6A7} Work in Progress',
    'wip.sub': 'Site under construction \u2022 Coming soon',
    'sky.ariaLabel': 'Decorative animated scene: a swirling black hole in space above a pixel-art ocean, while a small character in a red jacket walks in place along the water.',
    'footer.navLabel': 'Site links',
    'footer.now': 'Now',
    'footer.nowLabel': 'Now \u2014 what I am working on',
    'footer.githubLabel': 'DEF CON Radio on GitHub',
    'footer.talk': "Let's talk",
    'footer.talkLabel': "Let's talk",
    'now.navLabel': 'Terminal navigation',
    'now.closeLabel': 'Close Now panel',
    'now.maxLabel': 'Close Now panel (green window button)',
    'now.desc': 'A simulated Linux terminal window that types the command "{command}" and prints the contents of the current focus page.',
    'now.errorTitle': 'Could not load {file}.',
    'now.errorReason': 'Reason:',
    'now.offline': 'The site is unreachable right now \u2014 check your connection or reload.',
    'now.attemptedAt': 'Last attempt: {time}.',
    'now.retry': 'Retry:',
    'now.retryAction': 'try again',
    'now.unknownError': 'unknown error',
    'now.fallbackNotice': 'The Spanish version is unavailable right now \u2014 showing the English content.',
    'irc.privacyNote': "This chat is public. Nothing is recorded but the last 20 messages of the room - no email metadata, nothing else. Everything else lives in memory only. It's a safe place; use it with respect.",
  },
  es: {
    'page.skipLink': 'Saltar al contenido principal',
    'radio.regionLabel': 'Reproductor de radio en vivo',
    'radio.nowPlaying': 'Sonando ahora',
    'radio.buttonText': 'Radio',
    'radio.play': 'Reproducir la transmisi\u00f3n en vivo de DEF CON Radio',
    'radio.pause': 'Pausar la transmisi\u00f3n en vivo de DEF CON Radio',
    'wip.tag': '\u{1F6A7} Trabajo en progreso',
    'wip.sub': 'Sitio en construcci\u00f3n \u2022 Pr\u00f3ximamente',
    'sky.ariaLabel': 'Escena animada decorativa: un agujero negro en espiral en el espacio sobre un oc\u00e9ano pixelado, mientras un peque\u00f1o personaje con chaqueta roja camina sin avanzar sobre el agua.',
    'footer.navLabel': 'Enlaces del sitio',
    'footer.now': 'Ahora',
    'footer.nowLabel': 'Ahora \u2014 en qu\u00e9 estoy trabajando',
    'footer.githubLabel': 'DEF CON Radio en GitHub',
    'footer.talk': 'Hablemos',
    'footer.talkLabel': 'Hablemos',
    'now.navLabel': 'Navegaci\u00f3n de la terminal',
    'now.closeLabel': 'Cerrar el panel Ahora',
    'now.maxLabel': 'Cerrar el panel Ahora (bot\u00f3n verde de la ventana)',
    'now.desc': 'Ventana de terminal Linux simulada que escribe el comando "{command}" e imprime el contenido de la p\u00e1gina de enfoque actual.',
    'now.errorTitle': 'No se pudo cargar {file}.',
    'now.errorReason': 'Motivo:',
    'now.offline': 'El sitio no est\u00e1 disponible en este momento: revisa tu conexi\u00f3n o recarga la p\u00e1gina.',
    'now.attemptedAt': '\u00daltimo intento: {time}.',
    'now.retry': 'Reintentar:',
    'now.retryAction': 'intentar de nuevo',
    'now.unknownError': 'error desconocido',
    'now.fallbackNotice': 'La versi\u00f3n en espa\u00f1ol no est\u00e1 disponible en este momento; se muestra el contenido en ingl\u00e9s.',
    'irc.privacyNote': 'Este chat es p\u00fablico. No se guarda nada salvo los \u00faltimos 20 mensajes de la sala, ni metadatos de correo ni nada m\u00e1s. Todo lo dem\u00e1s vive solo en memoria. Es un lugar seguro; \u00fasalo con respeto.',
  },
};

export const BINDINGS = [
  { selector: '.skip-link', text: 'page.skipLink' },
  { selector: '.nav-radio-item', attrs: { 'aria-label': 'radio.regionLabel' } },
  { selector: '#radioTrackInfo', attrs: { 'aria-label': 'radio.nowPlaying' } },
  { selector: '.radio-label', text: 'radio.buttonText' },
  { selector: '.wip-tag', text: 'wip.tag' },
  { selector: '.wip-sub', text: 'wip.sub' },
  { selector: '#sky', attrs: { 'aria-label': 'sky.ariaLabel' } },
  { selector: '.footer-container', attrs: { 'aria-label': 'footer.navLabel' } },
  { selector: '#nowBtn', attrs: { 'aria-label': 'footer.nowLabel' } },
  { selector: '#nowBtn span[aria-hidden="true"]', text: 'footer.now' },
  { selector: '.github-btn', attrs: { 'aria-label': 'footer.githubLabel' } },
  { selector: '.talk-btn', attrs: { 'aria-label': 'footer.talkLabel' } },
  // CSS renders the mobile shimmer overlay from data-text, so both stay in sync.
  { selector: '.talk-label', text: 'footer.talk', attrs: { 'data-text': 'footer.talk' } },
  { selector: '.terminal-nav', attrs: { 'aria-label': 'now.navLabel' } },
  { selector: '#nowCloseBtn', attrs: { 'aria-label': 'now.closeLabel' } },
  { selector: '#nowMaxBtn', attrs: { 'aria-label': 'now.maxLabel' } },
  { selector: '#ircPrivacyNote', text: 'irc.privacyNote' },
];

export function normalizeLocale(value) {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LOCALES.includes(base) ? base : null;
}

export function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}

export function translate(key, locale = DEFAULT_LOCALE, vars, onMissing) {
  const table = MESSAGES[locale] || {};
  let value = table[key];
  if (typeof value !== 'string' || value === '') {
    if (typeof onMissing === 'function') onMissing(key, locale);
    value = MESSAGES[DEFAULT_LOCALE][key];
    if (typeof value !== 'string') return key;
  }
  return interpolate(value, vars);
}

export function findMissingBindingKeys(locale) {
  const target = normalizeLocale(locale);
  if (!target) return [];
  const missing = new Set();
  for (const binding of BINDINGS) {
    if (binding.text && !MESSAGES[target][binding.text]) missing.add(binding.text);
    if (binding.attrs) {
      for (const key of Object.values(binding.attrs)) {
        if (!MESSAGES[target][key]) missing.add(key);
      }
    }
  }
  return [...missing];
}

export function resolveLocalePreference({ search = '', stored = null, browserLanguages = [] } = {}) {
  let queryLocale = null;
  try {
    queryLocale = normalizeLocale(new URLSearchParams(search).get('lang'));
  } catch {
    queryLocale = null;
  }
  const storedLocale = normalizeLocale(stored);
  let browserLocale = null;
  for (const tag of browserLanguages) {
    const normalized = normalizeLocale(tag);
    if (normalized) {
      browserLocale = normalized;
      break;
    }
  }
  return {
    locale: queryLocale || storedLocale || browserLocale || DEFAULT_LOCALE,
    shouldPersist: Boolean(queryLocale || storedLocale),
  };
}

export function initI18n(win = window, doc = document) {
  const state = { locale: DEFAULT_LOCALE };
  const listeners = new Set();
  const warned = new Set();

  function warnMissing(key, locale) {
    const id = `${locale}:${key}`;
    if (warned.has(id)) return;
    warned.add(id);
    console.warn(`[i18n] missing "${key}" for "${locale}" \u2014 using English`);
  }

  function readStored() {
    try {
      return win.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  function writeStored(locale) {
    try {
      win.localStorage.setItem(STORAGE_KEY, locale);
    } catch (err) {
      console.warn('[i18n] could not save the language preference:', err);
    }
  }

  function browserLanguages() {
    const nav = win.navigator;
    if (!nav) return [];
    return Array.isArray(nav.languages) && nav.languages.length ? nav.languages : [nav.language];
  }

  function resolveInitialLocale() {
    return resolveLocalePreference({
      search: win.location?.search || '',
      stored: readStored(),
      browserLanguages: browserLanguages(),
    }).locale;
  }

  function apply() {
    for (const binding of BINDINGS) {
      const el = doc.querySelector(binding.selector);
      if (!el) continue;
      if (binding.text) el.textContent = translate(binding.text, state.locale, undefined, warnMissing);
      if (binding.attrs) {
        for (const [attribute, key] of Object.entries(binding.attrs)) {
          el.setAttribute(attribute, translate(key, state.locale, undefined, warnMissing));
        }
      }
    }
  }

  function setLocale(locale, options) {
    const target = normalizeLocale(locale);
    if (!target) return state.locale;
    const changed = target !== state.locale;
    state.locale = target;
    doc.documentElement.lang = DOCUMENT_TAGS[target] || target;
    apply();
    if (options && options.persist) writeStored(target);
    for (const listener of listeners) {
      try {
        listener(target, changed);
      } catch (err) {
        console.warn('[i18n] listener failed:', err);
      }
    }
    return state.locale;
  }

  function onChange(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function collectMissingKeys(locale, report) {
    const target = normalizeLocale(locale);
    if (!target) return;
    report(target, findMissingBindingKeys(target));
  }

  const api = {
    locales: SUPPORTED_LOCALES.slice(),
    defaultLocale: DEFAULT_LOCALE,
    storageKey: STORAGE_KEY,
    getLocale: () => state.locale,
    setLocale,
    t: (key, vars) => translate(key, state.locale, vars, warnMissing),
    apply,
    resolveInitialLocale,
    formatTag: () => FORMAT_TAGS[state.locale] || state.locale,
    collectMissingKeys,
    onChange,
  };

  // Preserve global entry point used by diagnostics and scripts/a11y-check.mjs.
  win.DEFCON_I18N = api;

  const initial = resolveLocalePreference({
    search: win.location?.search || '',
    stored: readStored(),
    browserLanguages: browserLanguages(),
  });
  setLocale(initial.locale, { persist: initial.shouldPersist });
  return api;
}
