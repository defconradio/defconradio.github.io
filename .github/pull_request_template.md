# PR Gate: Risk Notes & Validation Evidence

## Summary
<!-- What changed and why. Link the issue: fixes #<n> -->

## Scope & Autonomy Level
- **Autonomy Level:** Low / Medium / High
- **Task Scoping:** Bounded to this repository / branch / issue

## Risk Notes
- **Visible content touched?** (Yes/No — `index.html`, `walk/walk.html`, `now.md`, `style.css`)
- **Accessibility rules touched?** (landmarks, labels, live regions, focus styles, animations)
- **Workflow / CI touched?** (Yes/No — note any `.github/workflows/` modifications; the required check context is `axe-core`)
- **Ruleset / branch protection touched?** (Yes/No — `docs/ruleset.json`)
- **Secrets check:** no keys, tokens, or credentials committed

## Validation Evidence
- [ ] `node --check script.js` passes
- [ ] `node scripts/a11y-check.mjs` passes with the site served on port 8888 (axe-core: **0 violations** on both pages)
- [ ] HTML tag balance validated (see `.github/copilot-instructions.md`)
- [ ] `prefers-reduced-motion: reduce` still stops every animation and video
- [ ] Titles/headings unchanged or updated correctly (`DEFCON latam`, one `<h1>` per page)