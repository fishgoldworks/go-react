// Run browser contracts only against an installed archive and its React peer.
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';
import { installConsumer, reactVersions } from './consumer-install.mjs';
import { archiveForTest } from './package-archive.mjs';

const require = createRequire(import.meta.url);
const manifest = require('../package.json');

async function prepare(graph, archive, reactVersion) {
  await mkdir(graph);
  await installConsumer(graph, manifest, archive, { reactVersion, offline: false });
  await copyFile(new URL('../test/browser/contract-entry.jsx', import.meta.url), path.join(graph, 'app.jsx'));
  await build({
    absWorkingDir: graph,
    entryPoints: ['app.jsx'],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    outfile: path.join(graph, 'browser.js')
  });
  await build({
    stdin: {
      contents:
        "import React,{StrictMode} from 'react'; import{renderToString}from'react-dom/server'; import{createFixture}from'./app.jsx'; export function markup(){const {App}=createFixture();return renderToString(<StrictMode><App/></StrictMode>);}",
      resolveDir: graph,
      loader: 'jsx'
    },
    bundle: true,
    platform: 'node',
    packages: 'external',
    format: 'cjs',
    jsx: 'automatic',
    outfile: path.join(graph, 'ssr.cjs')
  });
  return {
    html: require(path.join(graph, 'ssr.cjs')).markup(),
    bundle: await readFile(path.join(graph, 'browser.js'))
  };
}

// Fulfil all requests in memory. No HTTP server or external sites are needed.
async function serve(page, fixture, mode) {
  const markup = mode === 'hydrate' ? fixture.html : '';
  const html = '<!doctype html><html><head><meta charset="utf-8"></head>' +
    '<body><main id="app">' + markup + '</main><script src="/browser.js"></script></body></html>';
  await page.route('**/*', route => {
    switch (route.request().url()) {
      case 'http://localhost/':
        return route.fulfill({ contentType: 'text/html', body: html });
      case 'http://localhost/browser.js':
        return route.fulfill({ contentType: 'application/javascript', body: fixture.bundle });
      default:
        return route.fulfill({ status: 204 });
    }
  });
}

async function run(page, mode) {
  const unexpected = [];
  const expected = [];
  page.on('pageerror', (error) =>
    (error.message.includes('expected-browser-boundary-failure') ? expected : unexpected).push(error.message)
  );
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (
      /The above error occurred in the <Broken> component[.:]/.test(text) &&
      text.includes('error boundary you provided')
    ) {
      expected.push(text);
      return;
    }
    (text.includes('expected-browser-boundary-failure') ? expected : unexpected).push(text);
  });
  await page.goto('http://localhost/');
  await page.waitForFunction(() => !!window.goReactFixture);
  assert.equal(await page.evaluate(() => window.goReactFixture.capabilities()), true);
  await page.evaluate((mode) => {
    window.__serverNode = document.querySelector('input[aria-label="composed ref"]');
    window.goReactFixture.mount(mode);
  }, mode);
  await page.waitForFunction(() => window.goReactFixture.snapshot().subscriptions === 2);
  assert.equal(await page.getByTestId('container').getAttribute('title'), 'native-container');
  if (mode === 'hydrate')
    assert.equal(
      await page.evaluate(() => window.__serverNode === window.goReactFixture.state.objectRef.current),
      true
    );
  const initial = await page.evaluate(() => window.goReactFixture.snapshot());
  assert.equal(initial.refs, 1);
  assert.equal(initial.controller, true);
  assert.ok(initial.mounts > 0 && initial.unmounts < initial.mounts, 'Live lifecycle callbacks must execute');
  assert.ok(initial.setups >= 2, 'Both source owners must subscribe');
  if (mode === 'mount') assert.ok(initial.setups >= 4, 'StrictMode mount must exercise setup/disposal');
  assert.deepEqual(initial.recoverable, []);
  await page.getByRole('textbox', { name: 'retained input' }).fill('user text');
  await page.evaluate(() => {
    window.__retainedNode = document.querySelector('input[aria-label="retained input"]');
  });
  await page.getByRole('button', { name: 'Toggle filter' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'retained input' }).inputValue(), 'user text');
  assert.equal(await page.getByRole('textbox', { name: 'removed input' }).count(), 0);
  assert.equal(
    await page.evaluate(() => window.__retainedNode === document.querySelector('input[aria-label="retained input"]')),
    true
  );
  await page.getByRole('button', { name: 'Cancel internal' }).click();
  assert.deepEqual(await page.evaluate(() => window.goReactFixture.snapshot().eventOrder), ['consumer']);
  await page.getByRole('button', { name: 'Emit update' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="provided"]').textContent === 'emitted' &&
      document.querySelector('[data-testid="enhanced"]').textContent === 'emitted'
  );
  assert.equal(await page.evaluate(() => window.goReactFixture.snapshot().setups), initial.setups);
  await page.evaluate(() => window.goReactFixture.resolve('A', 'ready-A'));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="editor"]')?.textContent === 'A:ready-A' &&
      !!window.goReactFixture.state.savedCallbacks.A
  );
  await page.getByRole('button', { name: 'Resource B', exact: true }).click();
  await page.waitForFunction(() => window.goReactFixture.snapshot().requests.includes('B'));
  await page.getByRole('button', { name: 'Resource C', exact: true }).click();
  await page.waitForFunction(() => window.goReactFixture.snapshot().requests.includes('C'));
  await page.evaluate(async () => {
    window.goReactFixture.resolve('B', 'stale-B');
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.getByTestId('loading').count(), 1);
  assert.equal(await page.getByTestId('editor').count(), 0);
  await page.evaluate(() => window.goReactFixture.resolve('C', 'ready-C'));
  await page.waitForFunction(() => document.querySelector('[data-testid="editor"]')?.textContent === 'C:ready-C');
  assert.equal(await page.evaluate(() => window.goReactFixture.saveOld('A')), true);
  assert.deepEqual(await page.evaluate(() => window.goReactFixture.snapshot().saves), [
    { key: 'A', value: { text: 'saved-old' } }
  ]);
  await page.getByRole('button', { name: 'Break boundary' }).click();
  await page.getByTestId('boundary-failed').waitFor();
  assert.equal(await page.evaluate(() => window.goReactFixture.snapshot().caught), 1);
  await page.getByRole('button', { name: 'Reset boundary' }).click();
  await page.getByTestId('boundary-healthy').waitFor();
  await page.getByRole('button', { name: 'Resource D', exact: true }).click();
  await page.waitForFunction(() => window.goReactFixture.snapshot().requests.includes('D'));
  await page.evaluate(() => window.goReactFixture.unmount());
  const final = await page.evaluate(() => window.goReactFixture.snapshot());
  assert.equal(final.refs, 0);
  assert.equal(final.objectRef, false);
  assert.equal(final.subscriptions, 0);
  assert.equal(final.controller, false);
  assert.equal(final.setups, final.disposals);
  assert.equal(final.mounts, final.unmounts);
  assert.ok(final.updates > 0, 'Update lifecycle callback must execute');
  assert.equal(final.refAttachments, final.refDisposals);
  assert.equal(final.controllerSetups, final.controllerDisposals);
  assert.deepEqual(final.recoverable, []);
  await page.evaluate(async () => {
    window.goReactFixture.reject('D', 'late-D');
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.locator('#app').textContent(), '');
  assert.deepEqual(await page.evaluate(() => window.goReactFixture.snapshot().loadErrors), []);
  assert.deepEqual(unexpected, [], JSON.stringify(unexpected));
  assert.ok(expected.length > 0, 'The deliberate render failure should reach the boundary.');
}

async function withoutGlobals(page, absent) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(names => {
    window.__retainedEvent = new CustomEvent('retained');
    for (const name of names) {
      if (name === 'Object.hasOwn') Object.hasOwn = undefined;
      else window[name] = undefined;
    }
  }, absent);
  await page.goto('http://localhost/');
  assert.equal(await page.evaluate(() => window.goReactFixture.capabilities()), true);
  assert.deepEqual(errors, []);
}

const root = await mkdtemp(path.join(os.tmpdir(), 'go-react-browser-'));
try {
  const archive = await archiveForTest(root);
  const fixtures = new Map();
  for (const version of reactVersions) {
    fixtures.set(version, await prepare(path.join(root, version), archive, version));
  }
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch({ headless: true });
    try {
      for (const [version, fixture] of fixtures) {
        const cases = ['mount', 'hydrate', ['Event'], ['CustomEvent'], ['Event', 'CustomEvent'], ['Object.hasOwn']];
        for (const mode of cases) {
          const label = Array.isArray(mode) ? 'without ' + mode.join(' and ') : mode;
          console.log(engine.name(), browser.version(), 'React', version, label);
          const page = await browser.newPage();
          try {
            await serve(page, fixture, mode);
            if (Array.isArray(mode)) await withoutGlobals(page, mode);
            else await run(page, mode);
          } finally {
            await page.close();
          }
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await rm(root, { recursive: true, force: true });
}
