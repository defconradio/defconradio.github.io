# Repository instructions — DEFCON latam

This is a static site (`index.html`, `style.css`, `script.js`, `now.md`, plus a secondary
page at `walk/walk.html`). Accessibility is a hard requirement, not a nice-to-have: every
new text element, image, video, button, dialog or animation must be tested with
**axe-core** before the change is considered complete.

## When you add or change any visible content

axe-core (WCAG 2.1 A + AA + best-practice) is a **mandatory gate**. A change that adds a
violation is not finished even if it looks right visually.

1. Make the change.
2. Serve the site locally (`python3 serve.py`) and scan every user-facing page with
   axe-core in a real browser:
   - `index.html` (`http://localhost:8888/`)
   - `walk/walk.html` (`http://localhost:8888/walk/walk.html`)
3. Zero violations must remain on both pages, including after interactions that change
   the DOM (open the Now dialog, start the radio player, resize the window).
4. Also confirm the site passes with `prefers-reduced-motion: reduce` — every animation
   and video must stop.

The minimal check (run from the repo root after `npm i` in an empty temp dir):

```js
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const axePath = new URL('node_modules/axe-core/axe.min.js', import.meta.url).pathname;
const browser = await puppeteer.default.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
for (const url of ['http://localhost:8888/', 'http://localhost:8888/walk/walk.html']) {
  await page.goto(url, { waitUntil: 'load' });
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
  }));
  console.log(url, results.violations.length ? JSON.stringify(results.violations) : 'OK');
}
await browser.close();
```

A merge is blocked when any of those scans reports violations.

## Content rules

- **Titles & headings.** The site title in `index.html` is `DEFCON latam`; the walk page
  title is `Walk scene — DEFCON latam`. Add a `<title>` to any new page. Every page has
  exactly one `<h1>`.
- **Labels.** Every interactive control (`<button>`, `<a>`, form fields) has an
  accessible name — `aria-label`, visible text, or both. Icon-only controls never rely
  on text inside them. Stateful controls announce their state (`aria-pressed`,
  `aria-expanded`, `aria-selected`).
- **Descriptive text.** Images created in CSS (sprites, backgrounds) are announced
  through an `aria-label` on a `role="img"` wrapper with the animated parts marked
  `aria-hidden="true"`. Real `<img>` elements always carry `alt=""` (decorative) or
  `alt="..."` (informative). Purely decorative animations carry no accessible name.
- **Live regions.** Content that updates automatically (the radio track ticker, the
  terminal output inside the Now dialog) lives in an element with `aria-live="polite"`
  so screen readers announce it.
- **Keyboard focus.** There are no custom widgets here, so the default browser focus
  ring must never be overridden away. If your change hides focus styles, it is rejected.
- **Reduced motion.** Honor `prefers-reduced-motion: reduce` — no looping animations,
  no autoplaying video, no blinking. The existing `@media (prefers-reduced-motion)` blocks
  in `style.css`, `walk/walk.css` and `script.js` (`initReducedMotion`) are the reference.
- **Terminal/terminal-dialog text.** The Now dialog simulates a terminal whose prompt
  is `latam@defcon: ~/now$`. Any prompt string lives in `index.html`; keep it consistent.

## Performance rules

- **Compositor-only animations.** Animate `transform` and `opacity` (never `background-position` or `box-shadow` inside `@keyframes`), and avoid `transition: all` on interactive chrome sitting above the background video.
- **Pause work off-screen.** Keep decorative video playback and CSS animations paused when `document.hidden` is true, when `prefers-reduced-motion: reduce` matches, or when `navigator.connection.saveData` is enabled.
- **Guarded polling.** Every `setInterval` must skip work when `document.hidden` is true, prevent overlapping in-flight requests, abort cleanly on dialog close/sign-out, and skip rewriting `innerHTML` when the rendered markup is unchanged.
- **Fast interaction response.** Load `script.js` with `defer`, preload `i18n.js` with `modulepreload`, and open dialogs immediately without blocking on `fetch()`.
- **Verify locally.** Run `node scripts/perf-check.mjs` after editing `index.html`, `style.css`, `walk/walk.css`, or `script.js`.

## Do not

- Do not add links to external resources from inside `.github/copilot-instructions.md` —
  Copilot cannot reach them and they rot. Write the rule inline.
- Do not disable axe rules globally to clear a CI failure; fix the underlying issue
  instead (suppressions, if ever needed, are narrow, owned and expiring — see
  `scripts/a11y-check.mjs`); the exact `context` string GitHub must require is
  documented in `docs/ruleset.json` and `docs/ruleset-ui.md`.
- Do not drop the `<title>` of a page when refactoring the header.

## Useful commands

```bash
# Local serve with no caching (phone testing)
python3 serve.py        # http://localhost:8888/

# Validate JS syntax
node --check script.js

# Validate HTML tag balance (Python stdlib only)
python3 - <<'EOF'
from html.parser import HTMLParser
import sys
class P(HTMLParser):
    def __init__(s): super().__init__(); s.stack=[]; s.err=[]
    def handle_starttag(s,t,a):
        if t not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}: s.stack.append(t)
    def handle_endtag(s,t):
        if t in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}: return
        if not s.stack or s.stack[-1]!=t: s.err.append(f'bad </{t}>'); return
        s.stack.pop()
for f in sys.argv[1:]:
    p=P(); p.feed(open(f).read()); print(f, 'OK' if not p.err and not p.stack else f'ERR {p.err} {p.stack}')
EOF
```
