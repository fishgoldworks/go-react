import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { root } from './package-layout.mjs';
import { packPackage } from './package-archive.mjs';

export async function createReleaseCandidate(destination = path.join(root, '.artifacts')) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs')], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Build failed (${result.status}); candidate was not packed.`);
  return packPackage(destination);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--destination' || !args[1]))
    throw new Error('Usage: npm run pack:package -- [--destination <directory>]');
  await createReleaseCandidate(args[1]);
}
