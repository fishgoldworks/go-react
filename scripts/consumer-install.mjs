import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPackageManager } from './package-manager.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const reactVersions = ['19.2.8', '18.3.1'];

// Detached Jest consumers run without the browser driver.
export function consumerTools({ devDependencies }) {
  const { playwright, ...tools } = devDependencies;
  return tools;
}

export async function installConsumer(graph, manifest, archive, {
  tools = false, renderer = false, offline = true, reactVersion = manifest.devDependencies.react
} = {}) {
  const vendor = path.join(graph, 'vendor');
  await mkdir(vendor, { recursive: true });
  await copyFile(archive, path.join(vendor, path.basename(archive)));
  // Reuse locked transitive resolutions and the Yarn cache, never checkout modules.
  if (offline) await copyFile(path.join(root, 'yarn.lock'), path.join(graph, 'yarn.lock'));
  await writeFile(path.join(graph, '.yarnrc.yml'), 'nodeLinker: node-modules\n');
  await writeFile(path.join(graph, 'package.json'), JSON.stringify({
    name: 'go-react-package-consumer', private: true, packageManager: manifest.packageManager,
    dependencies: {
      ...(tools ? consumerTools(manifest) : {}),
      [manifest.name]: `file:./vendor/${path.basename(archive)}`,
      react: reactVersion,
      'react-dom': reactVersion,
      ...(renderer ? { 'react-test-renderer': reactVersion } : {})
    }
  }, null, 2) + '\n');
  runPackageManager('corepack', ['yarn', 'install', '--mode=skip-build'], {
    cwd: graph,
    env: { ...process.env, YARN_ENABLE_NETWORK: offline ? '0' : '1', YARN_ENABLE_IMMUTABLE_INSTALLS: '0' }
  });
}
