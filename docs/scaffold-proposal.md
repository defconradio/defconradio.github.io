# Modular JS Scaffold (`refactor/modular-js-scaffold`)

Each interactive feature is split into a **pure logic module** (zero DOM/network globals, directly testable with `node --test`) paired with a **thin DOM shell** (`index.js` using `createElement` / `textContent`, zero `innerHTML`).

```text
index.html                 # loads <script type="module" src="js/main.js"> + modulepreload js/i18n.js
style.css                  # unchanged styles
walk/                      # self-contained pure-CSS scene (intentionally zero JS)
now.md / now.es.md         # localized Now panel content
script.js                  # thin compatibility shim -> ./js/main.js (removable after workflow edit)
i18n.js                    # thin compatibility shim -> ./js/i18n.js (removable after workflow edit)
js/
  main.js                  # boots features and wires shared i18n + dialog coordinator
  i18n.js                  # locale resolution, dictionary lookup, persistence + window.DEFCON_I18N
  dialog.js                # shared modal <dialog> open/close, backdrop hit-test, cross-dialog switch
  viewport.js              # reduced-motion / Save-Data / hidden-tab video pause + mobile fullscreen
  ticker/
    state.js               # pure: SomaFM track payload normalization + capped exponential backoff
    index.js               # <audio> toggle, ticker DOM updates, visibility-aware polling
  now-dialog/
    render.js              # pure: Markdown -> structured block/inline tokens + URL/offline helpers
    index.js               # <dialog> typing boot sequence, safe DOM rendering, now.<lang>.md fallback
  irc/
    state.js               # pure: API URL resolver, token masking, nick/MOTD/system-line helpers
    index.js               # <dialog> chat client, safe DOM rendering, document.hidden-guarded polling
```

## Key adjustments over the initial sketch

1. **Kept `walk/` 100% pure CSS (no `js/walk/engine.js` or `js/walk/index.js`).** Both `walk/walk.html` and `#sky/#sea/#bern` already animate via GPU-composited CSS (`translate3d`, `steps(6)`, `contain: strict`, and `@media (prefers-reduced-motion: reduce)`). Rewriting them as a JS `requestAnimationFrame`/canvas loop would move work onto the main thread for no gain. Tab-visibility and reduced-motion pausing for the `<video>` element live in `js/viewport.js`.
2. **Extracted `js/irc/` and `js/dialog.js`.** The existing `script.js` also contained the `#defcon.lat` terminal chat dialog and cross-dialog backdrop switching helpers, so they follow the same pure `state.js` + DOM `index.js` pattern instead of bloating `js/main.js`.
3. **Structured tokens instead of `innerHTML`.** Both `js/now-dialog/index.js` and `js/irc/index.js` construct nodes strictly with `document.createElement`, `DocumentFragment`, and `textContent`.
4. **Non-breaking root shims for CI.** `.github/workflows/evaluation.yml` and `.github/workflows/orchestration.yml` currently run `node --check script.js` and `node --check i18n.js`. Keeping 1-line re-export shims preserves those checks' *intent*, but the shims need `package.json` with `"type": "module"` — otherwise Node parses the root `.js` files as CommonJS and `node --check script.js` / `node --check i18n.js` fail with `Cannot use import statement outside a module` (and `node --test scripts/frontend-modules.test.mjs` fails to import `js/**/*.js`). This branch adds that `package.json` (no dependencies), so the shims and the new `js/**` modules all load as ESM.

## Optional follow-up: remove root `script.js` and `i18n.js` shims

Update your syntax check step in `.github/workflows/evaluation.yml` (and `orchestration.yml`) to check `js/**/*.js`:

```bash
find js -name '*.js' -print0 | xargs -0 -n1 node --check
```

Then delete root `script.js` and `i18n.js`.
