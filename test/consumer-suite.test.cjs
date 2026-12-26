// Detached consumers must receive every public test and the packed documentation.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

async function fixture() {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'go-react-consumer-test-'));
  const repository = path.join(base, 'repo');
  const consumer = path.join(base, 'consumer');
  for (const directory of ['test/nested', 'test/.tmp', 'test/source', 'src']) await fs.mkdir(path.join(repository, directory), { recursive: true });
  await fs.mkdir(path.join(consumer, 'node_modules/go-react/docs'), { recursive: true });
  await fs.writeFile(path.join(repository, 'babel.config.cjs'), 'module.exports = {};\n');
  await fs.writeFile(path.join(repository, 'README.md'), 'NOT the packed README');
  await fs.writeFile(path.join(consumer, 'node_modules/go-react/README.md'), 'PACKED README');
  await fs.writeFile(path.join(consumer, 'node_modules/go-react/docs/API.md'), 'PACKED API');
  await fs.writeFile(path.join(repository, 'test/one.test.js'), 'test one\n');
  await fs.writeFile(path.join(repository, 'test/nested/two.test.js'), 'test two\n');
  await fs.writeFile(path.join(repository, 'test/.tmp/ignored.test.js'), 'ignored');
  await fs.writeFile(path.join(repository, 'test/tooling.test.cjs'), 'not a public Jest contract');
  await fs.writeFile(path.join(repository, 'test/source/internal.test.js'), 'source only');
  return { base, repository, consumer };
}

test('consumer setup recursively copies public contracts and uses the installed package README', async () => {
  const { preparePublicContracts } = await import('../scripts/consumer-suite.mjs');
  const { base, repository, consumer } = await fixture();
  try {
    assert.equal(await preparePublicContracts(repository, consumer), 2);
    assert.equal(await fs.readFile(path.join(consumer, 'test/one.test.js'), 'utf8'), 'test one\n');
    assert.equal(await fs.readFile(path.join(consumer, 'test/nested/two.test.js'), 'utf8'), 'test two\n');
    assert.equal(await fs.readFile(path.join(consumer, 'README.md'), 'utf8'), 'PACKED README');
    assert.equal(await fs.readFile(path.join(consumer, 'docs/API.md'), 'utf8'), 'PACKED API');
    await assert.rejects(fs.access(path.join(consumer, 'test/.tmp')));
    await assert.rejects(fs.access(path.join(consumer, 'test/tooling.test.cjs')));
    await assert.rejects(fs.access(path.join(consumer, 'src')));
    await assert.rejects(fs.access(path.join(consumer, 'test/source')));
    const config = require(path.join(consumer, 'jest.config.cjs'));
    assert.deepEqual(config.testMatch, ['<rootDir>/test/**/*.test.js']);
    assert.equal(config.moduleNameMapper['^go-react$'], '<rootDir>/node_modules/go-react/dist/index.cjs');
    assert.equal(config.collectCoverage, false);
  } finally { await fs.rm(base, { recursive: true, force: true }); }
});

for (const document of ['README.md', 'docs/API.md']) {
  test(`consumer setup fails when packed ${document} is missing`, async () => {
    const { preparePublicContracts } = await import('../scripts/consumer-suite.mjs');
    const { base, repository, consumer } = await fixture();
    try {
      await fs.rm(path.join(consumer, 'node_modules/go-react', document));
      await assert.rejects(preparePublicContracts(repository, consumer), { code: 'ENOENT' });
    } finally { await fs.rm(base, { recursive: true, force: true }); }
  });
}
