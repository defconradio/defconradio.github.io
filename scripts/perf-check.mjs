#!/usr/bin/env node
/**
 * GH-600 Domain 4 static performance regression gate.
 * Zero external dependencies — inspects HTML, CSS, and JS for the runtime paint,
 * startup-blocking, and background-polling regressions fixed on 2026-12-11.
 *
 * Blocking failures (exit 1):
 *   - `@keyframes` animating `background-position` or `box-shadow` (forces per-frame paint)
 *   - `transition: all` in site stylesheets
 *   - `<script src="script.js">` loaded without `defer`
 *   - `setInterval(` callback in `script.js` that does not guard on `document.hidden`
 *
 * Advisory warnings (exit 0):
 *   - media files larger than 1 MB or unreferenced by HTML/CSS/JS
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXPENSIVE_KEYFRAME_PROPS = /\b(background-position|box-shadow)\s*:/i;
const TRANSITION_ALL_RE = /\btransition\s*:\s*all\b/i;
const MEDIA_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.png', '.jpg', '.jpeg', '.gif', '.webp']);
const LARGE_MEDIA_BYTES = 1024 * 1024;

export function findKeyframesViolations(css, fileLabel) {
  const issues = [];
  const headerRe = /@keyframes\s+([\w-]+)\s*\{/g;
  let match;
  while ((match = headerRe.exec(css)) !== null) {
    const name = match[1];
    let depth = 1;
    let cursor = headerRe.lastIndex;
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === '{') depth += 1;
      else if (css[cursor] === '}') depth -= 1;
      cursor += 1;
    }
    const body = css.slice(headerRe.lastIndex, cursor - 1);
    const bad = body.match(EXPENSIVE_KEYFRAME_PROPS);
    if (bad) {
      issues.push(`${fileLabel}: @keyframes ${name} animates non-composited property "${bad[1]}"`);
    }
  }
  return issues;
}

export function findTransitionAllViolations(css, fileLabel) {
  const issues = [];
  const lines = css.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (TRANSITION_ALL_RE.test(lines[i])) {
      issues.push(`${fileLabel}:${i + 1}: avoid "transition: all"; list explicit properties`);
    }
  }
  return issues;
}

export function findScriptTagViolations(html, fileLabel = 'index.html') {
  const issues = [];
  const tagRe = /<script\b[^>]*\bsrc=["'](?:script\.js|js\/main\.js)["'][^>]*>/gi;
  let match;
  while ((match = tagRe.exec(html)) !== null) {
    if (!/\b(defer|async)\b/i.test(match[0]) && !/\btype=["']module["']/i.test(match[0])) {
      issues.push(`${fileLabel}: <script src="script.js"> should include the "defer" attribute`);
    }
  }
  return issues;
}

export function findUnguardedIntervals(js, fileLabel = 'script.js') {
  const issues = [];
  const intervalRe = /setInterval\s*\(/g;
  let match;
  while ((match = intervalRe.exec(js)) !== null) {
    const snippet = js.slice(match.index, match.index + 240);
    if (!snippet.includes('document.hidden')) {
      const line = js.slice(0, match.index).split(/\r?\n/).length;
      issues.push(`${fileLabel}:${line}: setInterval() must guard against running while document.hidden is true`);
    }
  }
  return issues;
}

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

export function auditRepo(root) {
  const errors = [];
  const warnings = [];

  for (const relCss of ['style.css', 'walk/walk.css']) {
    const css = readFileSync(join(root, relCss), 'utf8');
    errors.push(...findKeyframesViolations(css, relCss));
    errors.push(...findTransitionAllViolations(css, relCss));
  }

  const indexHtml = readFileSync(join(root, 'index.html'), 'utf8');
  errors.push(...findScriptTagViolations(indexHtml, 'index.html'));

  const jsFiles = [];
  for (const rel of ['script.js', 'i18n.js']) {
    try {
      const content = readFileSync(join(root, rel), 'utf8');
      jsFiles.push({ rel, content });
    } catch {
      // Optional once root compatibility shims are removed.
    }
  }
  const jsDir = join(root, 'js');
  try {
    for (const full of walkFiles(jsDir)) {
      if (extname(full).toLowerCase() !== '.js') continue;
      const rel = relative(root, full).replace(/\\/g, '/');
      jsFiles.push({ rel, content: readFileSync(full, 'utf8') });
    }
  } catch {
    // No js/ directory present.
  }

  for (const file of jsFiles) {
    errors.push(...findUnguardedIntervals(file.content, file.rel));
  }

  const corpus = [
    indexHtml,
    readFileSync(join(root, 'walk/walk.html'), 'utf8'),
    readFileSync(join(root, 'style.css'), 'utf8'),
    readFileSync(join(root, 'walk/walk.css'), 'utf8'),
    ...jsFiles.map((f) => f.content),
  ].join('\n');

  for (const full of walkFiles(root)) {
    if (!MEDIA_EXTENSIONS.has(extname(full).toLowerCase())) continue;
    const rel = relative(root, full).replace(/\\/g, '/');
    const size = statSync(full).size;
    if (size > LARGE_MEDIA_BYTES) {
      warnings.push(`${rel}: ${(size / (1024 * 1024)).toFixed(2)} MB (over 1 MB advisory budget)`);
    }
    const baseName = rel.split('/').pop();
    if (!corpus.includes(rel) && !corpus.includes(baseName)) {
      warnings.push(`${rel}: unreferenced media file`);
    }
  }

  return { errors, warnings };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { errors, warnings } = auditRepo(process.cwd());
  for (const warning of warnings) {
    console.warn(`[perf-check warning] ${warning}`);
  }
  if (errors.length > 0) {
    for (const err of errors) {
      console.error(`[perf-check error] ${err}`);
    }
    process.exit(1);
  }
  console.log(`perf-check passed (${warnings.length} advisory warning${warnings.length === 1 ? '' : 's'}).`);
}
