/**
 * Site-wide accessibility gate — axe-core against every user-facing page.
 *
 * Run locally before committing, or from CI. Exits non-zero when any page reports a
 * violation, which is what blocks a merge when this script is wired into the
 * .github/workflows/accessibility.yml job (see that file for the required-check setup).
 *
 * Usage:
 *   node scripts/a11y-check.mjs                 # scans http://localhost:8888/ + walk page
 *   A11Y_PORT=9000 node scripts/a11y-check.mjs  # custom port
 *
 * Dependencies:  npm i --save-dev puppeteer-core axe-core
 * Browser:       chromium at /usr/bin/google-chrome-stable (override A11Y_BROWSER)
 *
 * Tags scanned (the conformance this repository commits to):
 *   wcag2a, wcag2aa, wcag21a, wcag21aa, best-practice
 *   To widen the gate, add 'wcag22aa' to TAGS below and re-run; do not silence an
 *   individual rule to clear a failure.
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, extname } from 'node:path';

const PORT = process.env.A11Y_PORT || 8888;
const BASE = `http://localhost:${PORT}`;
const BROWSER = process.env.A11Y_BROWSER || '/usr/bin/google-chrome-stable';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];

// 1. Discover every real HTML page the site publishes (root + walk subdir).
function discoverRoutes(root) {
  const routes = [];
  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    if (entry.startsWith('.') || !statSync(full).isFile()) continue;
    if (extname(entry) === '.html') routes.push('/'.replace(/\/$/, '') + '/' + entry);
  }
  for (const sub of readdirSync(root).filter(d => statSync(join(root, d)).isDirectory())) {
    if (sub.startsWith('.')) continue;
    for (const entry of readdirSync(join(root, sub))) {
      if (extname(entry) === '.html') routes.push(`/${sub}/${entry}`);
    }
  }
  return routes.sort();
}

const ROUTES = discoverRoutes(process.cwd()).map(r => ({ path: r, url: BASE + r }));
// The root page is served as / (the file index.html), not /index.html — normalize.
for (const r of ROUTES) if (r.path === '/index.html') { r.path = '/'; r.url = BASE; }

if (!ROUTES.length) {
  console.error('No HTML pages found to scan.');
  process.exit(1);
}

function findBrowser() {
  const candidates = [BROWSER, process.env.A11Y_BROWSER].filter(Boolean);
  // Playwright's Chromium (installed by CI) and common distro binaries.
  const glob = (base) => {
    try {
      return readdirSync(base, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .flatMap(d => [
          join(base, d.name, 'chrome-linux', 'chrome'),
          join(base, d.name, 'chrome-linux64', 'chrome'),
        ]);
    } catch { return []; }
  };
  candidates.push(...glob(join(process.env.HOME || '', '.cache', 'ms-playwright')));
  for (const c of ['chromium', 'chromium-browser', 'google-chrome']) {
    try { candidates.push(execSync(`command -v ${c}`, { shell: '/bin/bash' }).toString().trim()); } catch {}
  }
  return candidates.find(c => { try { return statSync(c).isFile(); } catch { return false; } });
}

const launch = puppeteer.default?.launch ?? puppeteer.launch;
const browser = await launch({
  executablePath: findBrowser(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

let failed = 0;
const summary = [];
for (const route of ROUTES) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(route.url, { waitUntil: 'load', timeout: 30000 });
    const axePath = join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js');
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(async (tags) => await axe.run(document, {
      runOnly: { type: 'tag', values: tags },
    }), TAGS);
    const viol = results.violations;
    if (!viol.length && !errors.length) {
      summary.push({ route: route.path, ok: true, details: [] });
      console.log(`  PASS  ${route.url}`);
    } else {
      failed++;
      const details = [
        ...viol.map(v => `[${v.impact}] ${v.id}: ${v.help}`),
        ...errors.map(e => `pageerror: ${e}`),
      ];
      summary.push({ route: route.path, ok: false, details });
      console.log(`  FAIL  ${route.url}`);
      for (const d of details) console.log(`      ${d}`);
    }
    await page.close();
  } catch (err) {
    failed++;
    summary.push({ route: route.path, ok: false, details: [err.message] });
    console.log(`  ERROR ${route.url} — ${err.message}`);
    try { await page.close(); } catch {}
  }
}

await browser.close();

// GH-600 Domain 3: leave a durable, auditable verdict behind. Only written when
// the runner provides $GITHUB_STEP_SUMMARY, so local runs are byte-identical to
// before. The required check context stays "axe-core" either way.
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    '### axe-core accessibility gate',
    '',
    `Tags: \`${TAGS.join(', ')}\``,
    '',
    '| Page | Result |',
    '|---|---|',
    ...summary.map(r => `| \`${r.route}\` | ${r.ok ? '✅ PASS' : '❌ FAIL'} |`),
    '',
  ];
  const bad = summary.filter(r => !r.ok);
  if (bad.length) {
    lines.push('Details:', '', '```');
    for (const r of bad) for (const d of r.details) lines.push(`${r.route}: ${d}`);
    lines.push('```');
  }
  lines.push(
    failed ? '**Result: FAILED** — merge blocked.' : '**Result: 0 violations.**',
    ''
  );
  const { appendFileSync } = await import('node:fs');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
}

process.exit(failed ? 1 : 0);
