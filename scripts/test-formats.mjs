import { spawnSync } from 'node:child_process';

// Run in a fresh process so stale CJS/ESM caches cannot conceal a broken build.
export function checkFormats(directory, api) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createRequire } from 'node:module';
    import { pathToFileURL } from 'node:url';
    import path from 'node:path';
    const [directory, names] = process.argv.slice(1).map(value => JSON.parse(value));
    const require = createRequire(path.join(directory, 'index.cjs'));
    const cjs = require('./index.cjs');
    const esm = await import(pathToFileURL(path.join(directory, 'index.mjs')));
    assert.deepEqual(Object.keys(cjs).sort(), names.map(entry => entry.name).sort());
    assert.strictEqual(esm.default, cjs);
    assert.deepEqual(Object.keys(esm).sort(), [...Object.keys(cjs), 'default'].sort());
    for (const { name, imported } of names) {
      assert.strictEqual(esm[name], cjs[name], name + ' root identity');
      if (imported !== 'default') continue;
      assert.strictEqual(require('./' + name + '.cjs'), cjs[name], name + ' CJS identity');
      const subpath = await import(pathToFileURL(path.join(directory, name + '.mjs')));
      assert.strictEqual(subpath.default, cjs[name], name + ' ESM default identity');
      assert.strictEqual(subpath[name], cjs[name], name + ' ESM named identity');
    }
    assert.deepEqual(cjs.asArray('format smoke'), ['format smoke']);
  `, JSON.stringify(directory), JSON.stringify(api)], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Distribution format validation failed:\n${result.stdout}${result.stderr}`);
}
