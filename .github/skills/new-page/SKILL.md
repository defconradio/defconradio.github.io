---
name: new-page
description: Scaffolds a new user-facing HTML page for defcon.lat with the mandatory axe-core accessibility baseline.
disable-model-invocation: true
---
Scaffold a new page for this static site:

1. Create the HTML file with the required head: `<meta charset>`, viewport
   `width=device-width, initial-scale=1.0` (never `user-scalable=no`),
   `<title>` (site title pattern: `DEFCON latam`), and `lang` on `<html>`.
2. Exactly one `<h1>` per page. Add a skip link `<a class="skip-link" href="#main">`
   and `<main id="main" tabindex="-1">`.
3. Every interactive control gets an accessible name (`aria-label`, visible text, or
   both). Stateful controls declare `aria-pressed` / `aria-expanded`.
4. Decorative CSS art goes inside a `role="img"` wrapper with an `aria-label`,
   animated parts `aria-hidden="true"`; real `<img>` always carries `alt`.
5. Auto-updating content lives in an element with `aria-live="polite"`.
6. Never override the browser focus ring; honor
   `@media (prefers-reduced-motion: reduce)` for every animation/video.
7. No registration needed: `scripts/a11y-check.mjs` discovers every `.html` file in
   the repository, so the new page is scanned automatically. (Keep it out of
   directories whose name starts with `.`.)
8. Validate: `python3 serve.py` then `node scripts/a11y-check.mjs` — must report 0
   violations before the change is done.