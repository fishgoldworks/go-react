// Adding a public suite must automatically exercise both source and dist.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function run(target, ...args) {
  // Run as an external CLI, not as another child of Node's internal test worker.
  const env = { ...process.env, FORCE_COLOR: '0' };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/test.mjs'), target, ...args], {
    cwd: root, encoding: 'utf8', env, timeout: 30000
  });
  if (result.error) throw result.error;
  return result;
}
function javascriptTests(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === '.tmp' || entry.name === 'source') return [];
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? javascriptTests(filename) : entry.name.endsWith('.test.js') ? [filename] : [];
  }).sort();
}
function listed(target) {
  const result = run(target, '--listTests', '--json');
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout).sort();
}

test('public tests are automatically discovered against source and dist', () => {
  const directory = fs.mkdtempSync(path.join(root, 'test', 'discovery-'));
  try {
    const filename = path.join(directory, 'future-contract.test.js');
    fs.writeFileSync(filename, "test('future contract', () => {});\n");
    fs.mkdirSync(path.join(directory, '.tmp'));
    fs.writeFileSync(path.join(directory, '.tmp/ignored.test.js'), "test('ignore temp', () => {});\n");
    const expected = javascriptTests(path.join(root, 'test'));
    assert.deepEqual(listed('dist'), expected);
    const source = listed('source');
    assert.ok(!source.some(filename => filename.includes(`${path.sep}.tmp${path.sep}`)));
    for (const publicTest of expected) assert.ok(source.includes(publicTest), publicTest);
    assert.ok(source.some(file => file.includes(`${path.sep}test${path.sep}source${path.sep}`)));
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('public suites import the public API instead of bypassing distribution mapping', () => {
  for (const filename of javascriptTests(path.join(root, 'test'))) {
    const text = fs.readFileSync(filename, 'utf8');
    assert.doesNotMatch(text, /(?:from\s*|require\s*\(\s*)['"][^'"]*(?:\.\.\/src|\.\.\/dist|\.\.\/package\b)/, filename);
  }
});

test('new Node package/tooling tests are discovered without another hardcoded list', () => {
  const directory = fs.mkdtempSync(path.join(root, 'test', 'discovery-'));
  try {
    fs.writeFileSync(path.join(directory, 'future-export.test.cjs'),
      "const test = require('node:test'); test('__dynamic_discovery_sentinel__', () => {});\n");
    const result = run('exports', '--test-reporter=tap', '--test-name-pattern=__dynamic_discovery_sentinel__');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /ok \d+ - __dynamic_discovery_sentinel__/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('the runner rejects an unknown target', () => {
  const result = run('unknown');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Test target must be/);
});
