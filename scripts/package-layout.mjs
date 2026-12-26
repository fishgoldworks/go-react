// Derive the consumer manifest and inventory from the public API, never from development scripts.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const packageRoot = path.join(root, 'package');
export const consumerFiles = ['README.md', 'docs/API.md', 'LICENSE.md', 'CHANGELOG.md'];

function entryPoints(api) {
  return ['index', ...api.filter((entry) => entry.imported === 'default').map((entry) => entry.name)];
}

export function consumerManifest(metadata, api) {
  const { name, version, description, license, keywords, repository, dependencies, peerDependencies } = metadata;
  const entries = {};
  for (const entry of entryPoints(api)) {
    const base = './dist/' + entry;
    entries[entry === 'index' ? '.' : './' + entry] = {
      import: base + '.mjs',
      require: base + '.cjs',
      default: base + '.cjs'
    };
  }
  return {
    name,
    version,
    description,
    license,
    keywords,
    repository,
    main: entries['.'].require,
    module: entries['.'].import,
    exports: entries,
    files: ['dist/', 'src/**/*.js', 'src/**/*.jsx', ...consumerFiles],
    sideEffects: false,
    dependencies,
    peerDependencies
  };
}

export function expectedInventory(api, sources) {
  const modules = sources.flatMap((file) => {
    const compiled = file.replace(/^src\//, 'dist/modules/').replace(/\.(js|jsx)$/, '.cjs');
    return [compiled, compiled + '.map'];
  });
  return [
    'package.json',
    ...consumerFiles,
    ...sources,
    ...modules,
    ...entryPoints(api).flatMap((name) => ['dist/' + name + '.cjs', 'dist/' + name + '.mjs'])
  ].sort();
}
