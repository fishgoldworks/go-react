// Discover tests by directory/convention instead of maintaining file lists.
// Public suites outside test/source exercise the API against both targets.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = process.argv[2] ?? 'source';
if (!['source', 'dist', 'exports'].includes(target)) {
  throw new Error('Test target must be source, dist or exports.');
}

function nodeTests(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.')) return [];
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? nodeTests(filename) : entry.name.endsWith('.test.cjs') ? [filename] : [];
  }).sort();
}

const extraArgs = process.argv.slice(3);
if (extraArgs.includes('--coverage') && !extraArgs.some(arg => arg.startsWith('--coverageDirectory'))) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'go-react-coverage-'));
  extraArgs.push('--coverageDirectory=' + directory);
  console.log('Coverage reports: ' + directory);
}
const args = target === 'exports'
  ? ['--test', ...extraArgs, ...nodeTests(path.join(root, 'test'))]
  : [path.join(root, 'node_modules/jest/bin/jest.js'), '--runInBand', ...extraArgs];
const result = spawnSync(process.execPath, args, {
  cwd: root, stdio: 'inherit', env: { ...process.env, GO_REACT_TARGET: target }
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
