// Run deliberate mistakes in an isolated copy of the composition tests.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-composition-sensitivity-'));
const tests = ['test/composition-interactions.test.js', 'test/behavior-oracles.test.js'];
const edits = [
  ['skip object-ref cleanup', 'src/util/composeRefs.js', 'ref.current = null;', '/* deliberately skip clearing the object ref */'],
  ['descend despite shallow mode', 'src/internal/visitChildElements.js', 'if (deep && child.props.children != null)', 'if (child.props.children != null)'],
  ['erase caller false/zero/empty values', 'src/internal/mergeProps.js', 'if (value !== undefined)', 'if (value)'],
  ['reuse one resource for different keys', 'src/withPersistence.jsx', 'key={resourceKey}', 'key="same-resource"'],
  ['omit factory forwarded ref', 'src/createFactory.js', 'return forwardRef && ref != null', 'return false'],
  ['disable reset-key recovery', 'src/ErrorBoundary.jsx', 'this.state.hasError && prevState.hasError', 'this.state.hasError && false'],
];
function run(name) {
  const resultPath = path.join(work, 'jest-results.json');
  const child = spawnSync(process.execPath, [path.join(root, 'node_modules/jest/bin/jest.js'),
    '--runInBand', '--no-cache', '--runTestsByPath', ...tests, '--json', '--outputFile', resultPath],
    { cwd: work, encoding: 'utf8', timeout: 60000, env: { ...process.env, GO_REACT_TARGET: 'source' } });
  if (child.error) throw child.error;
  const data = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  const failures = data.testResults.flatMap(suite => suite.assertionResults)
    .filter(test => test.status === 'failed').map(test => test.fullName);

  return { exit: child.status, passed: data.numPassedTests, failed: data.numFailedTests, failures };
}
try {
  for (const name of ['src', 'test']) fs.cpSync(path.join(root, name), path.join(work, name), { recursive: true });
  for (const name of ['babel.config.cjs', 'jest.config.cjs', 'package.json']) fs.copyFileSync(path.join(root, name), path.join(work, name));
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(work, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  const baseline = run('baseline');
  if (baseline.exit !== 0 || baseline.passed !== 41) throw new Error('The unchanged 41-case composition suite must pass first.');
  const results = [];
  for (let index = 0; index < edits.length; index++) {
    const [label, relative, before, after] = edits[index];
    const file = path.join(work, relative), original = fs.readFileSync(file, 'utf8');
    if (!original.includes(before)) throw new Error(`Mutation no longer applies: ${label}`);
    try {
      fs.writeFileSync(file, original.replaceAll(before, after));
      const result = run(String(index + 1));
      if (result.exit === 0 || result.failed === 0 || result.failures.length === 0) {
        throw new Error(`Composition tests did not detect mutation by a failing assertion: ${label}`);
      }
      results.push({ label, file: relative, ...result });
    } finally { fs.writeFileSync(file, original); }
  }
  const restored = run('restored');
  if (restored.exit !== 0 || restored.passed !== 41) throw new Error('Restored composition suite must pass.');
  const report = { baseline, mutations: results, detected: results.length, total: edits.length, restored,
    limitation: 'Selected deliberate mistakes, not exhaustive mutation testing or a comprehensive mutation score.' };

  console.log(JSON.stringify({ detected: results.length, total: edits.length, baselinePassed: baseline.passed, restoredPassed: restored.passed }));
} finally { fs.rmSync(work, { recursive: true, force: true }); }
