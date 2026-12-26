import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { root } from './package-layout.mjs';
import { createReleaseCandidate } from './pack-package.mjs';
import { tarballArgument, validateArchive } from './package-archive.mjs';
import { runPackageManager } from './package-manager.mjs';

const args = process.argv.slice(2);
const all = args[0] === '--all';
if (all) args.shift();
const supplied = args.length ? tarballArgument(args) : undefined;
const temporary = supplied ? undefined : await mkdtemp(path.join(os.tmpdir(), 'go-react-verify-'));

function run(script, ...args) {
  const parameters = args.length ? ['--', ...args] : [];
  runPackageManager('npm', ['run', script, ...parameters], { cwd: root, stdio: 'inherit' });
}

try {
  const archive = supplied ?? await createReleaseCandidate(temporary);
  const candidate = await validateArchive(archive);
  // A supplied archive is never replaced. Build local output separately for source and loader checks.
  if (supplied) run('build');
  for (const script of ['test:docs', 'coverage', 'test:build', 'test:artifacts']) run(script);
  run('test:package', '--tarball', archive);
  if (all) {
    run('test:react-matrix', '--tarball', archive);
    run('test:browser', '--tarball', archive);
    run('test:mutations');
  }
  const { sha256, bytes, files } = await validateArchive(archive);
  assert.equal(sha256, candidate.sha256, 'Archive changed during verification.');
  console.log('Verified archive', { sha256, bytes, files });
} finally {
  if (temporary) await rm(temporary, { recursive: true, force: true });
}
