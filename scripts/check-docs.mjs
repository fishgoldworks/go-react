// Validate canonical and installed documentation using the same public inventory.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from '@babel/core';
import { consumerManifest } from './package-layout.mjs';
import { readPublicApi } from './public-api.mjs';
import { anchorFor, readDocumentationApi } from './docs-data.mjs';
const sharedReadme = createRequire(import.meta.url)('./lib/check-library-readme.cjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function checkDocumentation(directory = root) {
  directory = path.resolve(directory);
  const api = await readPublicApi(import.meta.url);
  const { entries } = await readDocumentationApi();
  const names = new Set(api.map((entry) => entry.name));
  const helpers = new Set(api.filter((entry) => entry.imported === 'default').map((entry) => entry.name));
  const metadata = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
  const manifest = directory === root ? consumerManifest(metadata, api) : metadata;
  const documents = new Map();
  for (const filename of ['README.md', 'docs/API.md', 'CHANGELOG.md'])
    documents.set(filename, (await readFile(path.join(directory, filename), 'utf8')).replace(/\r\n/g, '\n'));
  const readme = documents.get('README.md');
  const reference = documents.get('docs/API.md');
  sharedReadme.checkOwnership(directory, { git: directory === root });
  sharedReadme(readme, 'README.md');
  for (const helper of helpers) assert.ok(manifest.exports['./' + helper], 'Missing export map entry: ' + helper);
  const tasks = readme.split('\n## Common tasks\n')[1].split('\n## API summary\n')[0];
  assert.deepEqual(
    [...tasks.matchAll(/^\| \d+ \| \[[^\]]+\]\(#([^)]+)\)/gm)].map(([, target]) => target),
    [...tasks.matchAll(/^### (.+)$/gm)].map(([, heading]) => anchorFor(heading)),
    'Common tasks must link to each recipe in order.'
  );
  for (const entry of entries) {
    assert.ok(reference.includes(`\n### \`${entry.signature}\`\n`), `Undocumented API: ${entry.name}`);
    assert.ok(readme.includes(`](docs/API.md#${entry.anchor})`), `Missing API summary row: ${entry.name}`);
  }
  for (const { name } of api)
    assert.ok(
      entries.some((entry) => entry.name === name),
      `Undocumented root export: ${name}`
    );
  assert.ok(
    readme.includes(`**Version:** [${manifest.version}](CHANGELOG.md)`),
    'README version differs from package.json.'
  );
  assert.ok(
    reference.includes(`Version [${manifest.version}](../CHANGELOG.md)`),
    'API version differs from package.json.'
  );
  let examples = 0;
  const anchorsByFile = new Map();
  for (const [filename, document] of documents) {
    for (const [, language, code] of document.matchAll(/```(javascript|jsx|json)\n([\s\S]*?)```/g)) {
      if (language === 'json') JSON.parse(code);
      else {
        const ast = parseSync(code, {
          configFile: false,
          babelrc: false,
          sourceType: 'module',
          parserOpts: { plugins: ['jsx'] }
        });
        for (const node of ast.program.body) {
          if (node.type !== 'ImportDeclaration') continue;
          const source = node.source.value;
          if (source !== manifest.name && !source.startsWith(manifest.name + '/')) continue;
          const subpath = source.slice(manifest.name.length + 1);
          if (subpath && !helpers.has(subpath)) throw new Error(`Invalid example subpath in ${filename}: ${subpath}`);
          for (const specifier of node.specifiers) {
            if (specifier.type === 'ImportNamespaceSpecifier' || specifier.type === 'ImportDefaultSpecifier') continue;
            if (!(subpath ? specifier.imported.name === subpath : names.has(specifier.imported.name)))
              throw new Error(`Invalid example import in ${filename}: ${specifier.imported.name}`);
          }
        }
      }
      examples++;
    }
    for (const [, link] of document.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|mailto:)/.test(link)) continue;
      const [file, fragment] = link.split('#');
      const destination = file ? path.resolve(directory, path.dirname(filename), file) : path.join(directory, filename);
      assert.ok(
        destination === directory || destination.startsWith(directory + path.sep),
        `Documentation link leaves package: ${link}`
      );
      if (!anchorsByFile.has(destination)) {
        const target = (await readFile(destination, 'utf8')).replace(/\r\n/g, '\n');
        const headings = [...target.matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) => anchorFor(heading));
        anchorsByFile.set(destination, new Set(headings));
      }
      if (fragment) {
        assert.ok(anchorsByFile.get(destination).has(fragment), `Broken ${filename} anchor: ${link}`);
      }
    }
  }
  console.log(
    `Documentation verified: ${api.length} named exports, ${entries.length}/${entries.length} public reference entries, ${examples} JavaScript/JSX/JSON examples and cross-document links.`
  );
  return { exports: api.length, entries: entries.length, examples };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert.ok(
    args.length === 0 || (args.length === 2 && args[0] === '--package-root'),
    'Usage: node scripts/check-docs.mjs [--package-root directory]'
  );
  await checkDocumentation(args.length ? path.resolve(args[1]) : root);
}
