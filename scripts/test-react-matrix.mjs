// Optional networked React 18/19 and browser matrix; separate from offline validation.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { preparePublicContracts } from './consumer-suite.mjs';
import { installConsumer, reactVersions } from './consumer-install.mjs';
import { archiveForTest } from './package-archive.mjs';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, '..');
const manifest = JSON.parse(await readFile(path.join(repositoryRoot, 'package.json'), 'utf8'));

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', env: { ...process.env }, shell: false });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} failed (${result.status})\n${result.error ?? ''}\n${result.stdout ?? ''}${result.stderr ?? ''}`
    );
  }
  return `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
}

async function runMatrix(archive) {
  for (const reactVersion of reactVersions) {
    const graph = await mkdtemp(path.join(os.tmpdir(), `go-react-${reactVersion.replaceAll('.', '-')}-`));
    try {
      await installConsumer(graph, manifest, archive, { reactVersion, tools: true, renderer: true, offline: false });

      await writeFile(
        path.join(graph, 'probe.cjs'),
        `const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const TestRenderer = require('react-test-renderer');
const api = require('go-react');
const factorySubpath = require('go-react/createFactory');
assert.strictEqual(factorySubpath, api.createFactory);
const packageRequire = createRequire(require.resolve('go-react'));
assert.strictEqual(packageRequire('react'), React);
const ref = React.createRef();
const Component = () => null;
const element = React.createElement(Component, { ref });
const errors = [];
const originalError = console.error;
const formatDiagnostics = (diagnostics) => diagnostics.map((args) => args.map(String).join(' ')).join('\\n');
console.error = (...args) => errors.push(args);
(async () => {
    try {
      assert.strictEqual(api.getElementPropValue(element, 'ref'), ref);
      assert.deepEqual(api.findElementsByType([null, element], Component), [element]);
      const refDiagnostics = errors.splice(0);
      const refWarnings = refDiagnostics.length;
      assert.equal(refWarnings, 0, formatDiagnostics(refDiagnostics));

      const Injected = api.createInjector({ dataSource: { answer: 42 } })(({ answer }) => React.createElement('span', null, answer), ['answer']);
      assert.equal(ReactDOMServer.renderToStaticMarkup(React.createElement(Injected)), '<span>42</span>');
      const setupDiagnostics = errors.splice(0);
      assert.equal(setupDiagnostics.length, 0, formatDiagnostics(setupDiagnostics));

      globalThis.IS_REACT_ACT_ENVIRONMENT = true;
      const Base = ({ value = 'base' }) => React.createElement('span', null, value);
      const Enhanced = api.createEnhancer({})(Base, null);
      const Persisted = api.withPersistence(Base, { storageKey: 'draft', load: async () => ({ value: 'loaded' }) });
      let enhancedRenderer;
      let persistedRenderer;
      await TestRenderer.act(async () => {
        enhancedRenderer = TestRenderer.create(React.createElement(Enhanced));
        persistedRenderer = TestRenderer.create(React.createElement(Persisted));
      });
      assert.equal(enhancedRenderer.toJSON().children[0], 'base');
      assert.equal(persistedRenderer.toJSON().children[0], 'loaded');
      const hocDiagnostics = errors.splice(0);
      const rendererDeprecationMessage = 'react-test-renderer is deprecated. See https://react.dev/warnings/react-test-renderer';
      const isRendererDeprecation = (args) => args.length === 1 && args[0] === rendererDeprecationMessage;
      const rendererDeprecations = hocDiagnostics.filter(isRendererDeprecation);
      const unexpectedHocDiagnostics = hocDiagnostics.filter((args) => !isRendererDeprecation(args));
      const hocRefWarnings = hocDiagnostics.filter((args) => String(args[0]).includes('Function components cannot be given refs'));
      const expectedRendererDeprecations = React.version.startsWith('19.') ? 2 : 0;
      assert.equal(rendererDeprecations.length, expectedRendererDeprecations, formatDiagnostics(hocDiagnostics));
      assert.equal(hocRefWarnings.length, 0, formatDiagnostics(hocRefWarnings));
      assert.equal(unexpectedHocDiagnostics.length, 0, formatDiagnostics(unexpectedHocDiagnostics));

      const esm = await import('go-react');
      const esmSubpath = await import('go-react/createFactory');
      assert.strictEqual(esm.default, api);
      assert.strictEqual(esm.createFactory, api.createFactory);
      assert.strictEqual(esmSubpath.default, api.createFactory);
      const moduleDiagnostics = errors.splice(0);
      assert.equal(moduleDiagnostics.length, 0, formatDiagnostics(moduleDiagnostics));
      console.log(JSON.stringify({
        react: React.version,
        cjsEsmIdentity: true,
        sharedReact: true,
        refWarnings,
        hocRefWarnings: hocRefWarnings.length,
        rendererDeprecationDiagnostics: rendererDeprecations.length,
        unexpectedDiagnostics: unexpectedHocDiagnostics.length
      }));
    } finally {
      console.error = originalError;
    }
})().catch((error) => { console.error(error); process.exitCode = 1; });
`
      );
      const probeOutput = run(process.execPath, ['probe.cjs'], graph);

      // Execute every public behaviour/README contract under each React major,
      // not just import/render smoke checks. The package and React resolve locally.
      const suites = await preparePublicContracts(repositoryRoot, graph);
      console.log(run(process.execPath, [path.join(graph, 'node_modules/jest/bin/jest.js'), '--runInBand'], graph));
      console.log(`React ${reactVersion}: ${suites} packed public contract suites passed.`);

      await writeFile(
        path.join(graph, 'browser-entry.mjs'),
        "import { EventComponent } from 'go-react';\nglobalThis.FishgoldEventComponent = EventComponent;\n"
      );
      const browserBuild = await build({
        absWorkingDir: graph,
        bundle: true,
        entryPoints: ['browser-entry.mjs'],
        format: 'iife',
        metafile: true,
        outfile: 'browser-bundle.js',
        platform: 'browser',
        write: false
      });
      const inputs = Object.keys(browserBuild.metafile.inputs).map((input) => input.replaceAll('\\', '/'));
      assert(inputs.some((input) => /node_modules\/events\/events\.js$/.test(input)), 'browser build did not resolve events');

      console.log(`${probeOutput} browserEvents=true`);
    } finally {
      await rm(graph, { recursive: true, force: true });
    }
  }
}

const archiveDirectory = await mkdtemp(path.join(os.tmpdir(), 'go-react-matrix-'));
try {
  await runMatrix(await archiveForTest(archiveDirectory));
} finally {
  await rm(archiveDirectory, { recursive: true, force: true });
}
