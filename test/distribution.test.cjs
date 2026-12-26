// Public package boundaries are tested in fresh processes, not require-cache assumptions.
const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '../package');
const pure = ['composeRefs', 'composeEventHandlers', 'findElement', 'findElements', 'asArray', 'findElementByProp', 'findElementsByProps', 'findElementsByType',
  'getElementPropValue', 'getElementPropValues', 'isValidDomProp', 'pickValidDomProps', 'pickElementProps'];
const client = ['useComposedRefs', 'EventComponent', 'Container', 'FilteredChildren', 'DynamicComponent', 'ErrorBoundary',
  'createEnhancer', 'createInjector', 'createProvide', 'createFactory', 'createDecorator', 'withPersistence'];

for (const name of pure) {
  test(`${name}: pure subpath imports under react-server without client evaluation`, () => {
    const result = spawnSync(process.execPath, ['--conditions=react-server', '--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { createRequire } from 'node:module';
      import helper, { ${name} } from 'go-react/${name}';
      const require = createRequire(import.meta.url);
      assert.equal(typeof helper, 'function');
      assert.strictEqual(helper, ${name});
      assert.strictEqual(helper, require('go-react/${name}'));
      assert(!Object.keys(require.cache).some(p => /EventComponent|createSourceReader/.test(p)));
    `], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  });
}
for (const name of client.concat('index')) {
  for (const extension of ['cjs', 'mjs']) {
    test(`${name}.${extension}: retains an explicit client boundary`, () => {
      assert.match(readFileSync(path.join(root, 'dist', `${name}.${extension}`), 'utf8'), /^['"]use client['"];?/);
    });
  }
}
test('asArray subpath loads no React, events, equality or go-fns dependency', () => {
  const result = spawnSync(process.execPath, ['-e', `
    const assert = require('node:assert/strict');
    const asArray = require('go-react/asArray');
    assert.deepEqual(asArray(1), [1]);
    assert(!Object.keys(require.cache).some(p => /[\\/]node_modules[\\/]/.test(p)));
  `], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
test('class inheritance uses the same canonical public constructors', () => {
  const api = require('../package/');
  for (const name of ['Container', 'DynamicComponent', 'ErrorBoundary']) {
    assert(new api[name]({}) instanceof api.EventComponent, `${name} EventComponent identity`);
  }
});
test('ESM default is the CJS API and all named exports retain identity', async () => {
  const api = require('../package/');
  const { default: defaultApi, ...named } = await import('../package/dist/index.mjs');
  assert.strictEqual(defaultApi, api);
  assert.equal(Object.hasOwn(api, 'default'), false);
  assert.deepEqual(Object.keys(named).sort(), Object.keys(api).sort());
  for (const name of Object.keys(api)) assert.strictEqual(named[name], api[name]);
});

test('default imports compiled to CommonJS resolve the same API object', () => {
  const { transformSync } = require('@babel/core');
  const { code } = transformSync("import api, { createProvide } from 'go-react'; module.exports = { api, createProvide };", {
    babelrc: false, configFile: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]]
  });
  const result = spawnSync(process.execPath, ['-e', code + `
    const assert = require('node:assert/strict');
    assert.strictEqual(module.exports.api, require('go-react'));
    assert.strictEqual(module.exports.createProvide, module.exports.api.createProvide);
  `], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
