const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

test('documentation generation updates both outputs and rejects drift without rewriting it', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-docs-test-'));
  try {
    for (const name of ['scripts', 'src', 'docs'])
      fs.cpSync(path.join(root, name), path.join(directory, name), { recursive: true });
    for (const name of ['package.json', 'README.md'])
      fs.copyFileSync(path.join(root, name), path.join(directory, name));
    fs.symlinkSync(
      path.join(root, 'node_modules'),
      path.join(directory, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    const run = (...args) =>
      spawnSync(process.execPath, ['scripts/docs.mjs', ...args], { cwd: directory, encoding: 'utf8' });
    for (const name of ['README.md', 'docs/API.md']) {
      const file = path.join(directory, name);
      fs.appendFileSync(file, '\nstale output\n');
      const before = fs.readFileSync(file, 'utf8');
      const check = run('--check');
      assert.notEqual(check.status, 0);
      assert.match(check.stderr, /is stale/);
      assert.equal(fs.readFileSync(file, 'utf8'), before);
      assert.equal(run().status, 0);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
    manifest.version = '0.0.0-doc-test';
    fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify(manifest));
    const generate = run();
    assert.equal(generate.status, 0, generate.stderr);
    assert.match(fs.readFileSync(path.join(directory, 'README.md'), 'utf8'), /\*\*Version:\*\* \[0\.0\.0-doc-test\]/);
    const guide = fs.readFileSync(path.join(directory, 'README.md'), 'utf8');
    assert.ok(guide.includes('npm install ./vendor/go-react-0.0.0-doc-test.tgz'));
    assert.ok(guide.includes('yarn add go-react@file:./vendor/go-react-0.0.0-doc-test.tgz'));
    assert.doesNotMatch(guide, /^(?:npm install|yarn add) go-react(?:$|@\d)/m);
    assert.match(fs.readFileSync(path.join(directory, 'docs/API.md'), 'utf8'), /Version \[0\.0\.0-doc-test\]/);
    assert.equal(run('--check').status, 0);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('consumer docs describe the current package without internal draft history', async () => {
  const { consumerFiles } = await import('./package-layout.mjs');
  const { version } = require('../package.json');
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  assert.ok(changelog.split(/\r?\n/).includes('## ' + version));
  assert.ok(!consumerFiles.includes('COMPATIBILITY.md'));
  for (const name of ['README.md', 'docs/API.md', 'CHANGELOG.md']) {
    const text = fs.readFileSync(path.join(root, name), 'utf8');
    assert.doesNotMatch(text, /@fishgold\/go-react|COMPATIBILITY\.md|\b0\.[1-4]\.\d+\b/, name);
  }
});

test('documentation includes callable attachments and override property contracts', async () => {
  const { readDocumentationApi } = await import('./docs-data.mjs');
  const { entries } = await readDocumentationApi();
  const names = new Set(entries.map((entry) => entry.name));
  for (const name of [
    'EventComponent.on',
    'EventComponent.off',
    'EventComponent.once',
    'EventComponent.notifyEvent',
    'EventComponent.getEventContext',
    'Container.getChildAt',
    'Container.getChildByKey',
    'Container.getChildById',
    'Container.getChildrenByType',
    'Container.getChildren',
    'ErrorBoundary.reset',
    'provide.overrides',
    'provide.overrides.set',
    'provide.overrides.get',
    'provide.overrides.has',
    'provide.overrides.delete',
    'inject',
    'provide',
    'withEnhancement'
  ])
    assert.ok(names.has(name), `Missing attached API reference: ${name}`);
});

test('cross-document fragment checking rejects a missing API heading', async () => {
  const { checkDocumentation } = await import('./check-docs.mjs');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-doc-links-'));
  try {
    fs.mkdirSync(path.join(directory, 'docs'));
    for (const name of ['README.md', 'CHANGELOG.md', 'LICENSE.md', 'docs/API.md'])
      fs.copyFileSync(path.join(root, name), path.join(directory, name));
    const { consumerManifest } = await import('./package-layout.mjs');
    const { readPublicApi } = await import('./public-api.mjs');
    const { pathToFileURL } = require('node:url');
    const metadata = require('../package.json');
    const manifest = consumerManifest(metadata, await readPublicApi(pathToFileURL(__filename)));
    fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify(manifest));
    await checkDocumentation(directory);
    const readme = path.join(directory, 'README.md');
    fs.appendFileSync(readme, '\n[Missing fragment](docs/API.md#nonexistent-heading)\n');
    await assert.rejects(checkDocumentation(directory), /Broken README.md anchor/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('retrieval reference entries keep their actual return contract before examples', async () => {
  const { readDocumentationApi } = await import('./docs-data.mjs');
  const { entries } = await readDocumentationApi();
  const reference = fs.readFileSync(path.join(root, 'docs/API.md'), 'utf8').replace(/\r\n/g, '\n');
  const affected = [
    'useComposedRefs',
    'findElement',
    'findElements',
    'findElementByProp',
    'findElementsByProps',
    'findElementsByType',
    'getElementPropValue',
    'getElementPropValues',
    'pickValidDomProps',
    'pickElementProps'
  ];
  for (const name of affected) {
    const entry = entries.find((item) => item.name === name);
    const marker = '\n### \x60' + entry.signature + '\x60\n';
    const start = reference.indexOf(marker) + marker.length;
    const rest = reference.slice(start);
    const next = rest.search(/\n### /);
    const section = next < 0 ? rest : rest.slice(0, next);
    assert.ok(section.trimStart().startsWith(entry.description), name + ': canonical opening differs');
    const result = section.split('**Returns**\n\n')[1].split('**Examples**')[0];
    assert.ok(result.startsWith('**\x60' + entry.type + '\x60**'), name + ': missing declared return type');
    assert.doesNotMatch(
      section.split('**Examples**')[1],
      /^Returns \*\*/m,
      name + ': return contract misplaced after examples'
    );
  }
});
