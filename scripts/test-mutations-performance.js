#!/usr/bin/env node
// Targeted negative controls run in a disposable copy, never patch the live source.
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-perf-sensitivity-'));
const mutations = [
  ['first-match condition', 'src/internal/visitChildElements.js', 'if (visit(child)) return child;', 'if (!visit(child)) return child;'],
  ['predicate error precedence', 'src/internal/visitChildElements.js', 'if (!iterationFailed && cleanupFailed)', 'if (cleanupFailed)'],
  ['mapped getter evaluated twice', 'src/internal/mergeProps.js', 'const value = mappedValues[key];', 'const value = (mappedValues[key], mappedValues[key]);'],
  ['child-props ownership', 'src/createEnhancer.js', 'stack.length === 1 ? { ...childProps } : withDefaults(...stack)', 'stack.length === 1 ? childProps : withDefaults(...stack)'],
  ['solitary context prop stripped', 'src/Container.jsx', " || 'eventContext' in rootElemProps", ''],
];
const report = { scope: 'Five selected behavioural mutations, not comprehensive mutation coverage.', checks: [] };
function run(label) {
  const output = path.join(temp, 'results.json');
  const result = spawnSync(process.execPath, [path.join(root,'node_modules/jest/bin/jest.js'), '--runInBand', '--runTestsByPath', 'test/performance-contracts.test.js', '--json', '--outputFile', output], {
    cwd: temp, env: { ...process.env, GO_REACT_TARGET: 'source' }, encoding:'utf8', timeout:30000,
  });
  if (result.error || !fs.existsSync(output)) throw result.error || new Error(result.stderr);
  const results = JSON.parse(fs.readFileSync(output, 'utf8'));
  const row = { label, exitCode: result.status, passed: results.numPassedTests, failed: results.numFailedTests, runtimeSuiteErrors: results.numRuntimeErrorTestSuites };
  report.checks.push(row); console.log(row);
  return row;
}
try {
  for (const file of ['package.json', 'babel.config.cjs', 'jest.config.cjs']) fs.copyFileSync(path.join(root,file), path.join(temp,file));
  fs.cpSync(path.join(root,'src'),path.join(temp,'src'),{recursive:true});
  fs.mkdirSync(path.join(temp,'test'));
  fs.copyFileSync(path.join(root,'test/performance-contracts.test.js'),path.join(temp,'test/performance-contracts.test.js'));
  fs.symlinkSync(path.join(root,'node_modules'),path.join(temp,'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  const before = run('unmodified candidate'); if(before.exitCode !== 0 || before.failed) throw new Error('Initial suite is not green.');
  for(const [label,file,from,to] of mutations) {
    const target=path.join(temp,file); const original=fs.readFileSync(target,'utf8');
    if(!original.includes(from)) throw new Error(`Mutation anchor missing: ${label}`);
    try {
      fs.writeFileSync(target, original.replace(from,to));
      const row = run(label);
      if(row.exitCode === 0 || !row.failed || row.runtimeSuiteErrors) throw new Error(`Mutation was not detected by failing tests: ${label}`);
    } finally { fs.writeFileSync(target,original); }
  }
  const restored=run('restored candidate'); if(restored.exitCode !== 0 || restored.failed) throw new Error('Restored suite failed.');
  report.detected=mutations.length;
} finally { fs.rmSync(temp,{recursive:true,force:true}); }
