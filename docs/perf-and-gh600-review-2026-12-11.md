# Performance & GH-600 Engineering Review (2026-12-11)

Baseline commit: `b95c740f204b1c0dcc561e3a9a275188252e59b3` (`master`)

## 1. Runtime Events & Rendering Findings (Fixed in This Branch)

| Area | File | Root Cause | Fix Applied |
|---|---|---|---|
| Full-width 60fps repaint | `style.css`, `walk/walk.css` | `#sea` (and `#sky` on `/walk`) animated `background-position` across the full viewport width every frame above the 1080p looping `<video>`, re-rasterizing a 45px blurred inset `box-shadow` continuously. | Moved tiled textures onto `::before` pseudo-elements animated via GPU-composited `transform: translate3d(...)`, isolated stacking/containment, and moved the inset vignette onto a static `::after` overlay. |
| Sprite sheet repaint | `style.css`, `walk/walk.css` | `#bern` stepped `background-position` across 6 frames on the main thread paint path. | Moved the 672x156 sprite onto `#bern::before` using `steps(6)` on `transform: translate3d(...)` with `contain: strict`. Removed dead `#gb` / `guy.png` CSS in `walk/walk.css`. |
| Idle button re-blur/repaint | `style.css` | `.radio-btn:not(.playing)` and `.radio-status-dot` animated `box-shadow`, `border-color`, and `background-color` continuously over `backdrop-filter: blur(4px)` and the playing video. Both `.radio-btn` and `.footer-btn` also used `transition: all`. | Replaced the animated glow with a static `::before` layer fading `opacity` (`0` to `1`), switched dot pulse to `opacity` + `transform`, and narrowed `transition` to explicit properties. |
| Hidden shimmer still ticking | `style.css` | `@media (orientation: landscape), (prefers-color-scheme: dark)` cleared `background-image` on `.talk-label` without setting `animation: none`, leaving the keyframe timer active invisibly. `hero-text-shimmer` also animated `background-position`. | Switched `hero-text-shimmer` to `opacity` and explicitly added `animation: none` in the landscape/dark-mode override (and completed the `prefers-reduced-motion: reduce` selector list to include `.radio-btn.playing .radio-status-dot`). |
| Background-tab video & animation burn | `script.js`, `style.css`, `index.html` | The 1080p MP4 video and CSS animations kept decoding/ticking when the tab was hidden (`document.hidden`) and when `navigator.connection.saveData` was enabled, with no poster frame during initial load. | Added a 38 KB first-frame poster (`assets/videos/optimized/blackhole-3-poster.jpg`), toggled `html.is-hidden` (`animation-play-state: paused`), and paused `<video>` playback on hidden tabs, reduced motion, and `Save-Data`. |
| Startup waterfall & duplicate handlers | `index.html`, `script.js` | `<script src="script.js">` lacked `defer`, `i18n.js` started loading only after `script.js` ran, and two `DOMContentLoaded` listeners both waited on `await i18nReady` before pausing video for reduced motion. | Added `<link rel="modulepreload" href="i18n.js">` and `defer` on `script.js`, merged the two listeners, and invoked `initReducedMotion()` and `initMobileFullscreen()` (with `passive: true` on `pointerdown`) before awaiting `i18nReady`. |
| Unthrottled radio metadata polling | `script.js` | `fetchTrackInfo()` polled SomaFM every 15s even while the tab was hidden, with no in-flight guard. | Guarded against overlapping requests and hidden tabs, refreshing once immediately on `visibilitychange` when playing. |
| Blocking Now dialog & leaked timer | `script.js` | Clicking **Now** awaited `fetch(file, { cache: 'no-store' })` before calling `showModal()`, and dismissing the dialog did not cancel `bootTimer`. | Opened the modal immediately while loading Markdown in parallel, added an in-memory session cache (bypassed on Retry), and cleared `bootTimer` on close/`Esc`. |
| Chat polling DOM thrashing & overlap | `script.js` | `syncIrc()` ran every 3s without an in-flight guard or `AbortController` (stacking requests during Render cold starts) and rewrote `ircLog.innerHTML` / `ircTokenList.innerHTML` unconditionally on every tick. `appendSystemLine()` also duplicated prior error rows until the next rebuild. | Added an in-flight lock with queued follow-up sync, `AbortController` cancellation on close/logout, HTML snapshot diffing before touching the DOM or measuring scroll layout, `.irc-system-line` deduplication, and an `res.ok` guard on token creation. |
| Now dialog `aria-hidden` focus bug | `index.html` | `<div class="window-buttons" aria-hidden="true">` wrapped focusable `#nowCloseBtn` and `#nowMaxBtn` buttons inside `nowDialog`. | Moved `aria-hidden="true"` to the decorative `.terminal-min-btn` span to match `ircDialog`. |

## 2. GH-600 Six-Domain Assessment

1. **Domain 1 — SDLC & Agent Instructions:** Added a concise `## Performance rules` section inline in `.github/copilot-instructions.md` so future agent edits follow the same compositor, visibility, and polling standards alongside accessibility.
2. **Domain 2 — Tools & Environment:** Updated `serve.py` to bind `127.0.0.1` by default (override with `HOST=0.0.0.0 python3 serve.py` for phone LAN testing) and emit `X-Content-Type-Options: nosniff`. *Follow-up:* pin `puppeteer-core` and `axe-core` versions in `.github/workflows/accessibility.yml`.
3. **Domain 3 — Memory & Durable State:** `scripts/session-state.mjs` and `durable-state.yml` are clean and deterministic. *Follow-up:* move root `plan_domain_3.md` under `docs/plans/` for consistency.
4. **Domain 4 — Evaluation & Quality Gates:** Added zero-dependency `scripts/perf-check.mjs` + `scripts/perf-check.test.mjs` so non-composited keyframes, `transition: all`, render-blocking `script.js`, and unguarded `setInterval` loops fail CI automatically while oversized/unreferenced media are logged as advisory warnings. *Follow-up:* rename `apagar_*` input prefixes in `quality-gate.yml` once shared callers no longer expect them.
5. **Domain 5 — Multi-Agent Coordination:** `orchestration.yml` and the three specialist agent specs keep ownership cleanly disjoint. *Follow-up:* run `node scripts/perf-check.mjs` inside the `repo-auditor` handoff lens.
6. **Domain 6 — Guardrails & Accountability:** `guardrails.mjs`, hook scripts, and `docs/ruleset.json` are solid. *Follow-up:* split the optional PR-comment job out of `quality-gate.yml` so `evaluation.yml` can drop `pull-requests: write` back to `contents: read`, and pin third-party Actions tags (`@v7`) to full 40-char commit SHAs.

## 3. Unreferenced Media Assets (Kept Intact — Optional Cleanup)

The following tracked files (~31.7 MB total) are not referenced by any HTML, CSS, or JS file in the repository. They were left untouched in this branch so nothing is removed without confirmation:

- `walk/background.mp4` (20.42 MB)
- `assets/videos/blackhole-3.mp4` (4.12 MB — unoptimized original)
- `assets/videos/blackhole-1.mp4` (3.45 MB)
- `assets/videos/optimized/blackhole-1-1920x1080-optimized.mp4` (2.19 MB)
- `assets/400x400_white.png` (0.48 MB)
- `assets/cielo.png` (0.02 MB — `walk/walk.css` loads `walk/cielo.png`)

To prune them later in this branch or a follow-up PR:

```bash
git rm walk/background.mp4 assets/videos/blackhole-3.mp4 assets/videos/blackhole-1.mp4   assets/videos/optimized/blackhole-1-1920x1080-optimized.mp4   assets/400x400_white.png assets/cielo.png
```

## 4. Enable `perf-check` in `.github/workflows/evaluation.yml`

The push token lacked GitHub's `workflow` scope, so `.github/workflows/evaluation.yml` was left untouched on this branch. Add `scripts/perf-check.mjs` and `scripts/perf-check.test.mjs` directly in GitHub:

```yaml
      apagar_lint: >-
        node --check script.js &&
        node --check i18n.js &&
        node --check scripts/a11y-check.mjs &&
        node --check scripts/session-state.mjs &&
        node --check scripts/evaluation.mjs &&
        node --check scripts/orchestration.mjs &&
        node --check scripts/orchestrate.mjs &&
        node --check scripts/guardrails.mjs &&
        node --check scripts/enforce-guardrail.mjs &&
        node --check scripts/perf-check.mjs &&
        node scripts/perf-check.mjs
      apagar_scan: >-
        node --test scripts/session-state.test.mjs scripts/evaluation.test.mjs scripts/orchestration.test.mjs scripts/guardrails.test.mjs scripts/perf-check.test.mjs
```
