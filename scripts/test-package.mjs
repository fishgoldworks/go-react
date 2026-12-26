// Exercise the real archive in a fresh consumer, with no checkout dependency links.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { preparePublicContracts } from './consumer-suite.mjs';
import { checkDocumentation } from './check-docs.mjs';
import { archiveForTest } from './package-archive.mjs';
import { installConsumer } from './consumer-install.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const graph = await mkdtemp(path.join(os.tmpdir(), 'go-react-packed-'));

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: graph, encoding: 'utf8' });
  if (result.error || result.status !== 0) throw new Error(result.error?.message ?? result.stderr);
  return `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
}

try {
  const archive = await archiveForTest(graph);
  await installConsumer(graph, manifest, archive);
  const destination = path.join(graph, 'node_modules/go-react');
  const installed = JSON.parse(await readFile(path.join(destination, 'package.json'), 'utf8'));
  assert.equal(installed.name, 'go-react');
  assert.equal(installed.version, manifest.version);
  assert.ok(Array.isArray(manifest.keywords) && manifest.keywords.length > 0, 'Missing package keywords');
  assert.equal(new Set(manifest.keywords).size, manifest.keywords.length, 'Duplicate package keywords');
  assert.deepEqual(installed.keywords, manifest.keywords, 'The installed package must preserve the source keywords');
  assert.deepEqual(installed.repository, manifest.repository);
  assert.equal(installed.dependencies['@fishgold/go-js'], undefined);
  for (const field of ['scripts', 'devDependencies', 'private', 'packageManager']) assert.equal(installed[field], undefined);
  await checkDocumentation(destination);
  for (const file of ['README.md', 'docs/API.md']) {
    assert.deepEqual(await readFile(path.join(destination, file)), await readFile(path.join(root, file)), file);
  }
  await writeFile(path.join(graph, 'consumer.cjs'), `
    const assert = require('node:assert/strict');
    const { createRequire } = require('node:module');
    const React = require('react');
    const ReactDOMServer = require('react-dom/server');
    const api = require('go-react');
    const packageRequire = createRequire(require.resolve('go-react'));
    assert.strictEqual(packageRequire('react'), React);
    assert.deepEqual(api.asArray('packed'), ['packed']);
    const html = ReactDOMServer.renderToStaticMarkup(React.createElement(api.Container, { as: 'section' }, 'packed'));
    assert.equal(html, '<section>packed</section>');
    const Injected = api.createInjector({ dataSource: { answer: 42 } })(({ answer }) => React.createElement('span', null, answer), ['answer']);
    assert.equal(ReactDOMServer.renderToStaticMarkup(React.createElement(Injected)), '<span>42</span>');
    let loads = 0;
    const Persisted = api.withPersistence(() => null, { storageKey: 'draft', load: () => { loads++; return {}; }, placeholder: 'loading' });
    assert.equal(ReactDOMServer.renderToStaticMarkup(React.createElement(Persisted)), 'loading');
    assert.equal(loads, 0);
    (async () => {
      const esm = await import('go-react');
      assert.strictEqual(esm.default, api);
      assert.deepEqual(Object.keys(esm).sort(), [...Object.keys(api), 'default'].sort());
      for (const name of Object.keys(api)) {
        assert.strictEqual(esm[name], api[name]);
        if (name.endsWith('_EVENT_TYPES')) continue;
        assert.strictEqual(require('go-react/' + name), api[name]);
        const subpath = await import('go-react/' + name);
        assert.strictEqual(subpath.default, api[name]);
        assert.strictEqual(subpath[name], api[name]);
      }
      assert(!Object.keys(require.cache).some(file => file.startsWith(${JSON.stringify(root + path.sep + 'src')}) || file.startsWith(${JSON.stringify(root + path.sep + 'package')})));
      console.log(JSON.stringify({ version: ${JSON.stringify(manifest.version)}, react: React.version, exports: Object.keys(api).length, identities: true, sharedReact: true, ssr: true, archiveOnlyLibrary: true }));
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `);
  console.log(run(['consumer.cjs']));
  await writeFile(path.join(graph, 'server.mjs'), `
    import assert from 'node:assert/strict';
    import React from 'react';
    import asArray from 'go-react/asArray';
    import findElementByProp from 'go-react/findElementByProp';
    import pickElementProps from 'go-react/pickElementProps';
    const element = React.createElement('span', { id: 'server' });
    assert.deepEqual(asArray(1), [1]);
    assert.strictEqual(findElementByProp(element, 'id', 'server'), element);
    assert.deepEqual(pickElementProps({ id: 'server', secret: true }, 'span'), { id: 'server' });
    console.log('Packed pure utilities execute under react-server conditions.');
  `);
  console.log(run(['--conditions=react-server', 'server.mjs']));
  // Import smoke checks alone cannot catch state/cleanup regressions.
  await installConsumer(graph, manifest, archive, { tools: true });
  const suites = await preparePublicContracts(root, graph);
  console.log(run([path.join(graph, 'node_modules/jest/bin/jest.js'), '--runInBand']));
  console.log(`Packed public contracts: ${suites} automatically discovered suites.`);
} finally {
  await rm(graph, { recursive: true, force: true });
}
