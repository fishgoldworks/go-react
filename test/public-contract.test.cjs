const assert = require('node:assert/strict');
const test = require('node:test');

const expectedExports = [
  'COMPONENT_EVENT_TYPES',
  'Container',
  'DynamicComponent',
  'ERROR_BOUNDARY_EVENT_TYPES',
  'ErrorBoundary',
  'EventComponent',
  'FilteredChildren',
  'asArray',
  'createDecorator',
  'createEnhancer',
  'createFactory',
  'createInjector',
  'createProvide',
  'findElementByProp',
  'findElementsByProps',
  'findElementsByType',
  'getElementPropValue',
  'getElementPropValues',
  'isValidDomProp',
  'pickElementProps',
  'pickValidDomProps',
  'withPersistence',
  'composeRefs', 'useComposedRefs', 'composeEventHandlers', 'findElement', 'findElements'
].sort();

test('CommonJS root exposes only supported public helpers', () => {
  const api = require('../package/dist/index.cjs');
  assert.deepEqual(Object.keys(api).sort(), expectedExports);
});

test('CommonJS and ESM helper subpaths preserve root identity', async () => {
  const cjs = require('../package/dist/index.cjs');
  const esm = await import('../package/dist/index.mjs');

  for (const name of expectedExports.filter((name) => !name.endsWith('_EVENT_TYPES'))) {
    assert.strictEqual(require(`../package/dist/${name}.cjs`), cjs[name], `${name} CommonJS identity`);
    const subpath = await import(`../package/dist/${name}.mjs`);
    assert.strictEqual(subpath.default, cjs[name], `${name} ESM subpath identity`);
    assert.strictEqual(subpath[name], cjs[name], `${name} ESM named subpath identity`);
    assert.strictEqual(esm[name], cjs[name], `${name} ESM root identity`);
  }
});
