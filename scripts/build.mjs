// Compile a canonical module graph, not a root bundle reloaded by every subpath.
// Babel is already a development dependency and does not require a platform binary.
import { copyFile, rm, mkdir, mkdtemp, rename, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { transformAsync } from '@babel/core';
import presetEnv from '@babel/preset-env';
import presetReact from '@babel/preset-react';
import { readPublicApi } from './public-api.mjs';
import { consumerFiles, consumerManifest, packageRoot as destination, root } from './package-layout.mjs';
import { checkFormats } from './test-formats.mjs';

const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const sourceRoot = path.join(root, 'src');
const api = await readPublicApi(import.meta.url);
const helpers = api.filter(entry => entry.imported === 'default');

async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'temp') continue;
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(filename));
    else if (/\.(js|jsx)$/.test(entry.name) && !/\.test\.(js|jsx)$/.test(entry.name)) files.push(filename);
  }
  return files.sort();
}

// Resolve local imports before changing their extension; all consumers then
// share exactly one CJS module instance, including superclass and context identities.
function rewriteLocalImports() {
  return {
    visitor: {
      'ImportDeclaration|ExportNamedDeclaration|ExportAllDeclaration'(nodePath, state) {
        const source = nodePath.node.source;
        if (!source?.value.startsWith('.')) return;
        const base = path.resolve(path.dirname(state.filename), source.value);
        const resolved = [base, `${base}.js`, `${base}.jsx`].find(file => /\.(js|jsx)$/.test(file) && existsSync(file));
        if (!resolved || !resolved.startsWith(`${sourceRoot}${path.sep}`)) {
          throw nodePath.buildCodeFrameError(`Unsupported local module: ${source.value}`);
        }
        source.value = path.relative(path.dirname(state.filename), resolved).replaceAll(path.sep, '/').replace(/\.(js|jsx)$/, '.cjs');
        if (!source.value.startsWith('.')) source.value = `./${source.value}`;
      }
    }
  };
}

async function compile(staged) {
  const dist = path.join(staged, 'dist');
  let count = 0;
  for (const filename of await sourceFiles(sourceRoot)) {
    const relative = path.relative(sourceRoot, filename).replace(/\.(js|jsx)$/, '.cjs');
    const output = path.join(dist, 'modules', relative);
    const source = await readFile(filename, 'utf8');
    const packagedSource = path.join(staged, path.relative(root, filename));
    await mkdir(path.dirname(packagedSource), { recursive: true });
    await writeFile(packagedSource, source);
    const compiled = await transformAsync(source, {
      filename, babelrc: false, configFile: false,
      sourceMaps: true,
      sourceFileName: path.relative(path.dirname(output), packagedSource).replaceAll(path.sep, '/'),
      presets: [
        [presetEnv, { targets: { node: '18', chrome: '80', firefox: '74', safari: '13.1' }, modules: 'commonjs' }],
        [presetReact, { runtime: 'automatic' }]
      ],
      plugins: [rewriteLocalImports]
    });
    await mkdir(path.dirname(output), { recursive: true });
    await writeFile(output, `${compiled.code}\n//# sourceMappingURL=${path.basename(output)}.map\n`);
    await writeFile(`${output}.map`, `${JSON.stringify(compiled.map)}\n`);
    count++;
  }

  const clientDirective = "'use client';\n";
  // Keep the original named getters and omit Babel's marker so transpiled
  // default imports resolve to the same CommonJS object as native ESM.
  const commonJs = `${clientDirective}const api = require('./modules/index.cjs').default;
const { __esModule, ...named } = Object.getOwnPropertyDescriptors(api);
Object.defineProperties(module.exports, named);
`;
  const moduleJs = `${clientDirective}import api from './index.cjs';
export default api;
${api.map(({ name }) => `export const ${name} = api.${name};`).join('\n')}
`;
  await writeFile(path.join(dist, 'index.cjs'), commonJs);
  await writeFile(path.join(dist, 'index.mjs'), moduleJs);

  for (const { name, source, client } of helpers) {
    const directive = client ? clientDirective : '';
    const location = `./modules/${source.slice(2)}.cjs`;
    await writeFile(path.join(dist, `${name}.cjs`), `${directive}// An isolated entry point sharing the canonical implementation.\nmodule.exports = require('${location}').default;\n`);
    await writeFile(path.join(dist, `${name}.mjs`), `${directive}import value from './${name}.cjs';\nexport const ${name} = value;\nexport default value;\n`);
  }
  for (const file of consumerFiles) {
    const target = path.join(staged, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(root, file), target);
  }
  await writeFile(path.join(staged, 'package.json'), JSON.stringify(consumerManifest(metadata, api), null, 2) + '\n');
  return count;
}

async function replaceDistribution(staged) {
  const backup = staged + '-previous';
  let hadPrevious = false;
  try {
    await rename(destination, backup);
    hadPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(staged, destination);
  } catch (error) {
    if (hadPrevious) {
      try { await rename(backup, destination); }
      catch (restoreError) {
        throw new AggregateError([error, restoreError], 'Build replacement and rollback failed; previous distribution retained at ' + backup);
      }
    }
    throw error;
  }
  if (hadPrevious) await rm(backup, { recursive: true, force: true });
}

if (process.argv.length > 2) throw new Error('Usage: node scripts/build.mjs');
const staged = await mkdtemp(path.join(root, '.go-react-build-'));
let buildError;
let buildFailed = false;
try {
  const count = await compile(staged);
  checkFormats(path.join(staged, 'dist'), api);
  await replaceDistribution(staged);
  console.log('Built ' + count + ' canonical modules, ' + helpers.length + ' CJS/ESM subpath pairs and ' + api.length + ' named exports.');
} catch (error) {
  buildFailed = true;
  buildError = error;
  throw error;
} finally {
  try { await rm(staged, { recursive: true, force: true }); }
  catch (cleanupError) {
    if (buildFailed) throw new AggregateError([buildError, cleanupError], 'Build failed; staging cleanup also failed at ' + staged);
    throw cleanupError;
  }
}
