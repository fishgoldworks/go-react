#!/usr/bin/env node
// Paired, alternating production benchmarks; all results are consumed.
// No speed assertion in correctness CI: wall-clock measurements are environment-dependent.
'use strict';
process.env.NODE_ENV = 'production';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const { performance } = require('node:perf_hooks');
const { createRequire } = require('node:module');
const { createHash } = require('node:crypto');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const baselineRoot = path.resolve(option('--baseline', path.join(__dirname, '../benchmarks/baseline-0.3.2')));
const candidateRoot = path.resolve(option('--candidate', path.join(__dirname, '../package')));
const rounds = Number(option('--rounds', 9));
const duration = Number(option('--sample-ms', 120));
if (!Number.isInteger(rounds) || rounds < 3 || !Number.isFinite(duration) || duration < 10) throw new Error('Use rounds >= 3 and sample-ms >= 10.');
const candidateRequire = createRequire(path.join(candidateRoot, 'package.json'));
const React = candidateRequire('react');
const { renderToStaticMarkup } = candidateRequire('react-dom/server');
const baseline = createRequire(path.join(baselineRoot, 'package.json'))('./dist/index.cjs');
const candidate = candidateRequire('./dist/index.cjs');
const e = React.createElement;
let sink = 0;
const consume = value => {
  if (typeof value === 'number') sink = (sink + value) | 0;
  else if (typeof value === 'string') sink = (sink + value.length) | 0;
  else if (Array.isArray(value)) sink = (sink + value.length + (value[0]?.props?.i ?? 0)) | 0;
  else if (value) sink = (sink + (value.props?.i ?? Object.keys(value).length)) | 0;
};
const cases = require('../benchmarks/cases.js')(React, renderToStaticMarkup);
const filter = option('--filter', '');
function sample(fn, count) { const start = performance.now(); for (let i=0; i<count; i++) consume(fn()); return performance.now() - start; }
function median(values) { const s = [...values].sort((a,b) => a-b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; }
function readManifest(root) {
  const file = fs.existsSync(path.join(root, 'package.json')) ? 'package.json' : 'package-manifest.json';
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}
function hashDist(root) {
  const files = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(directory, entry.name)) : [path.join(directory, entry.name)]).sort();
  const hash = createHash('sha256');
  for (const file of files(path.join(root, 'dist'))) { hash.update(path.relative(root, file).split(path.sep).join('/')); hash.update('\0'); hash.update(fs.readFileSync(file)); }
  return hash.digest('hex');
}
const results = [];
for (const test of cases.filter(test => test.name.includes(filter))) {
  const a = test.make(baseline, baselineRoot); const b = test.make(candidate, candidateRoot);
  // Verify candidate and baseline answers before measuring, including SSR markup.
  assert.deepStrictEqual(b(), a(), `Fixture output differs: ${test.name}`);
  // Prime the same fixtures and consume results before timing.
  for (let i=0; i<2000; i++) { consume(a()); consume(b()); }
  let iterations = 16; let ms = 0;
  do { ms = sample(a, iterations); if (ms < 15) iterations *= 2; } while (ms < 15 && iterations < 2**24);
  iterations = Math.max(16, Math.round(iterations * duration / Math.max(ms, 0.1)));
  const oldSamples = []; const newSamples = [];
  for (let i=0; i<rounds; i++) {
    const runA = () => oldSamples.push(sample(a, iterations) * 1000 / iterations);
    const runB = () => newSamples.push(sample(b, iterations) * 1000 / iterations);
    if (i % 2) { runB(); runA(); } else { runA(); runB(); }
  }
  const oldUs = median(oldSamples); const newUs = median(newSamples);
  const row = { name: test.name, group: test.group, iterationsPerSample: iterations, baselineUs: oldUs, candidateUs: newUs, speedup: oldUs/newUs, timeReductionPercent: (1-newUs/oldUs)*100, baselineSamplesUs: oldSamples, candidateSamplesUs: newSamples };
  results.push(row);
  console.log(`${row.name.padEnd(34)} ${oldUs.toFixed(3).padStart(10)} -> ${newUs.toFixed(3).padStart(10)} us/op  ${row.speedup.toFixed(2)}x`);
}
const report = { node: process.version, react: React.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, production: true, rounds, targetSampleMs: duration, baselineVersion: readManifest(baselineRoot).version, candidateVersion: readManifest(candidateRoot).version, baselineRoot, candidateRoot, baselineDistSha256: hashDist(baselineRoot), candidateDistSha256: hashDist(candidateRoot), caveats: ['Microbenchmarks and Node SSR, not browser frame rates or whole-application speedups.', 'Alternating order after warmup; each row uses its own calibrated iteration count.', 'The bundled fixture and candidate use the installed go-fns and go-equality.', 'format-children is an internal-stage diagnostic; other cases exercise public API.', 'Unchanged controls expose environmental/JIT noise; no timing thresholds in correctness CI.'], sink, results };
const output = option('--output', '');
if (output) { fs.mkdirSync(path.dirname(path.resolve(output)), {recursive:true}); fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n'); }
