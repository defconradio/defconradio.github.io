import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findKeyframesViolations,
  findScriptTagViolations,
  findTransitionAllViolations,
  findUnguardedIntervals,
} from './perf-check.mjs';

test('flags background-position and box-shadow inside @keyframes', () => {
  const bad = '@keyframes move { 0% { background-position: 0; } 100% { background-position: -550px; } }';
  assert.equal(findKeyframesViolations(bad, 'style.css').length, 1);
  const shadow = '@keyframes glow { 50% { box-shadow: 0 0 12px #fff; } }';
  assert.equal(findKeyframesViolations(shadow, 'style.css').length, 1);
});

test('allows compositor-only transform and opacity keyframes', () => {
  const good = '@keyframes move { 0% { transform: translate3d(0,0,0); opacity: 0.5; } 100% { transform: translate3d(-10px,0,0); opacity: 1; } }';
  assert.deepEqual(findKeyframesViolations(good, 'style.css'), []);
});

test('flags transition: all but permits explicit transition properties', () => {
  assert.equal(findTransitionAllViolations('.btn { transition: all 0.2s; }', 'style.css').length, 1);
  assert.deepEqual(findTransitionAllViolations('.btn { transition: opacity 0.2s, color 0.2s; }', 'style.css'), []);
});

test('requires defer/async/module on script.js tag', () => {
  assert.equal(findScriptTagViolations('<script src="script.js"></script>').length, 1);
  assert.deepEqual(findScriptTagViolations('<script src="script.js" defer></script>'), []);
});

test('requires document.hidden guard inside setInterval callback', () => {
  assert.equal(findUnguardedIntervals('setInterval(fetchData, 3000);').length, 1);
  assert.deepEqual(
    findUnguardedIntervals('setInterval(() => { if (!document.hidden) fetchData(); }, 3000);'),
    [],
  );
});
