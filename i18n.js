/**
 * DEFCON latam — English/Spanish translation layer (ES module)
 * ---------------------------------------------------------------------------
 * Pure runtime: the page markup and stylesheets are not touched at all. This
 * module finds the existing elements by their current selectors and replaces
 * their text or accessible names. Text only — a translation can never inject
 * markup, because every write goes through textContent / setAttribute.
 *
 * It is imported by script.js with a dynamic `import()`, so index.html needs no
 * extra <script> tag. (walk/walk.html has no script and therefore stays English.)
 *
 * Language resolution order:
 *   1. supported explicit ?lang=en|es (a deliberate choice → persisted)
 *   2. saved explicit preference
 *   3. first supported entry of the browser's language list
 *   4. English
 * A language matches on its base tag, so es-MX/es-AR resolve to es, and an
 * unsupported value (e.g. ?lang=fr) never overrides a valid preference.
 */

const DEFAULT_LOCALE = 'en';
const SUPPORTED_LOCALES = ['en', 'es'];
const STORAGE_KEY = 'defcon-latam-language';

// Written to <html lang>; FORMAT is used for locale-sensitive formatting.
const DOCUMENT_TAGS = { en: 'en', es: 'es' };
const FORMAT_TAGS = { en: 'en', es: 'es-419' };

const MESSAGES = {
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

/**
 * The existing markup, targeted as-is. `text` sets textContent; `attrs` maps an
 * attribute name to a key. Nothing is added, removed, moved or restyled.
 */
const BINDINGS = [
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
  // CSS renders the mobile shimmer overlay from data-text, so both move together.
  { selector: '.talk-label', text: 'footer.talk', attrs: { 'data-text': 'footer.talk' } },
  { selector: '.terminal-nav', attrs: { 'aria-label': 'now.navLabel' } },
  { selector: '#nowCloseBtn', attrs: { 'aria-label': 'now.closeLabel' } },
  { selector: '#nowMaxBtn', attrs: { 'aria-label': 'now.maxLabel' } },
  { selector: '#ircPrivacyNote', text: 'irc.privacyNote' },
];

const state = { locale: DEFAULT_LOCALE };
const listeners = [];
const warned = new Set();

function normalizeLocale(value) {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LOCALES.indexOf(base) === -1 ? null : base;
}

function warnMissing(key, locale) {
  const id = `${locale}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(`[i18n] missing "${key}" for "${locale}" \u2014 using English`);
}

function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}

function translate(key, locale, vars) {
  const table = MESSAGES[locale] || {};
  let value = table[key];
  if (typeof value !== 'string' || value === '') {
    warnMissing(key, locale);
    value = MESSAGES[DEFAULT_LOCALE][key];
    if (typeof value !== 'string') return key;
  }
  return interpolate(value, vars);
}

function readQueryLocale() {
  try {
    return normalizeLocale(new URLSearchParams(window.location.search).get('lang'));
  } catch (err) {
    return null;
  }
}

function readStoredLocale() {
  try {
    return normalizeLocale(window.localStorage.getItem(STORAGE_KEY));
  } catch (err) {
    return null;
  }
}

function writeStoredLocale(locale) {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch (err) {
    // Storage can be blocked (private mode, policy). The current session keeps
    // the choice; only persistence across visits is lost.
    console.warn('[i18n] could not save the language preference:', err);
  }
}

function detectBrowserLocale() {
  const tags = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language];
  for (const tag of tags) {
    const locale = normalizeLocale(tag);
    if (locale) return locale;
  }
  return null;
}

function resolveInitialLocale() {
  return readQueryLocale() || readStoredLocale() || detectBrowserLocale() || DEFAULT_LOCALE;
}

function getLocale() {
  return state.locale;
}

function formatTag() {
  return FORMAT_TAGS[state.locale] || state.locale;
}

function translateActive(key, vars) {
  return translate(key, state.locale, vars);
}

function apply() {
  for (const binding of BINDINGS) {
    const el = document.querySelector(binding.selector);
    if (!el) continue;
    if (binding.text) el.textContent = translate(binding.text, state.locale);
    if (binding.attrs) {
      for (const attribute of Object.keys(binding.attrs)) {
        el.setAttribute(attribute, translate(binding.attrs[attribute], state.locale));
      }
    }
  }
}

/**
 * Report the keys a locale is missing, without leaving the page translated.
 * Used by scripts/a11y-check.mjs to assert both dictionaries are complete.
 */
function collectMissingKeys(locale, report) {
  const target = normalizeLocale(locale);
  if (!target) return;

  const missing = new Set();
  for (const binding of BINDINGS) {
    if (binding.text && !MESSAGES[target][binding.text]) missing.add(binding.text);
    if (binding.attrs) {
      for (const key of Object.values(binding.attrs)) {
        if (!MESSAGES[target][key]) missing.add(key);
      }
    }
  }
  report(target, [...missing]);
}

function setLocale(locale, options) {
  const target = normalizeLocale(locale);
  if (!target) return state.locale;

  const changed = target !== state.locale;
  state.locale = target;
  document.documentElement.lang = DOCUMENT_TAGS[target] || target;
  apply();
  if (options && options.persist) writeStoredLocale(target);

  listeners.forEach((listener) => {
    try {
      listener(target, changed);
    } catch (err) {
      console.warn('[i18n] listener failed:', err);
    }
  });
  return state.locale;
}

function onChange(listener) {
  if (typeof listener === 'function') listeners.push(listener);
}

const api = {
  locales: SUPPORTED_LOCALES.slice(),
  defaultLocale: DEFAULT_LOCALE,
  storageKey: STORAGE_KEY,
  getLocale,
  setLocale,
  t: translateActive,
  apply,
  resolveInitialLocale,
  formatTag,
  collectMissingKeys,
  onChange,
};

/*
 * Delivery contract — this file must never contain `import` or `export`, so the
 * same bytes can run two ways:
 *   - http(s): script.js does `import('./i18n.js')`; the module body simply
 *     assigns the API below to `window` (module scope can still write globals).
 *   - file:// : import() is blocked by CORS in every browser, so script.js falls
 *     back to this file's English defaults and the page stays fully readable.
 * `window.DEFCON_I18N` is the single entry point both paths read.
 */
window.DEFCON_I18N = api;

// Apply the resolved language as early as possible. An explicit choice (link
// or saved preference) is persisted; auto-detection is not.
const queryLocale = readQueryLocale();
const storedLocale = readStoredLocale();
setLocale(queryLocale || storedLocale || detectBrowserLocale() || DEFAULT_LOCALE, {
  persist: Boolean(queryLocale || storedLocale),
});
