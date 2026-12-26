const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function fixture(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-build-test-'));
  try {
    for (const name of ['scripts', 'src', 'docs'])
      fs.cpSync(path.join(root, name), path.join(directory, name), { recursive: true });
    for (const name of ['package.json', 'README.md', 'LICENSE.md', 'CHANGELOG.md'])
      fs.copyFileSync(path.join(root, name), path.join(directory, name));
    fs.symlinkSync(
      path.join(root, 'node_modules'),
      path.join(directory, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    fs.mkdirSync(path.join(directory, 'package'));
    fs.writeFileSync(path.join(directory, 'package', 'previous.txt'), 'previous distribution');
    run(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function build(directory, injection = '') {
  const preload = path.join(directory, 'inject.cjs');
  fs.writeFileSync(preload, injection);
  const result = spawnSync(process.execPath, ['--require', preload, 'scripts/build.mjs'], {
    cwd: directory,
    encoding: 'utf8',
    timeout: 30000
  });
  assert.ifError(result.error);
  return result;
}
const remaining = (directory) => fs.readdirSync(directory).filter((name) => name.startsWith('.go-react-build-'));
const previous = (directory) =>
  assert.equal(fs.readFileSync(path.join(directory, 'package/previous.txt'), 'utf8'), 'previous distribution');

test('failed compilation preserves the previous distribution and removes staging files', () =>
  fixture((directory) => {
    fs.writeFileSync(path.join(directory, 'src/invalid.js'), 'export const = ;');
    const result = build(directory);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /invalid.js/);
    previous(directory);
    assert.deepEqual(remaining(directory), []);
  }));

test('staged format validation preserves the previous distribution on import failure', () =>
  fixture((directory) => {
    fs.appendFileSync(path.join(directory, 'src/util/asArray.js'), '\nthrow new Error("staged import failure");\n');
    const result = build(directory);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /staged import failure/);
    previous(directory);
    assert.deepEqual(remaining(directory), []);
  }));

function failRename(restore) {
  return `const fs = require('node:fs'); const path = require('node:path');
    const rename = fs.promises.rename;
    fs.promises.rename = async (from, to) => {
      if (path.basename(to) === 'package' && (${restore} || !String(from).endsWith('-previous'))) {
        throw new Error('injected replacement failure: ' + from);
      }
      return rename(from, to);
    };
    require('node:module').syncBuiltinESMExports();`;
}
test('failed replacement restores the previous distribution', () =>
  fixture((directory) => {
    const result = build(directory, failRename(false));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /injected replacement failure/);
    previous(directory);
    assert.deepEqual(remaining(directory), []);
  }));

test('failed rollback retains and reports the previous distribution backup', () =>
  fixture((directory) => {
    const result = build(directory, failRename(true));
    assert.notEqual(result.status, 0);
    const backups = remaining(directory);
    assert.equal(backups.length, 1);
    assert.ok(backups[0].endsWith('-previous'));
    assert.ok(result.stderr.includes(path.join(directory, backups[0])));
    assert.equal(fs.readFileSync(path.join(directory, backups[0], 'previous.txt'), 'utf8'), 'previous distribution');
  }));

test('successful builds replace obsolete artifacts with reproducible complete output', () =>
  fixture((directory) => {
    const first = build(directory);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(fs.existsSync(path.join(directory, 'package/previous.txt')), false);
    const snapshot = () =>
      fs
        .readdirSync(path.join(directory, 'package'), { recursive: true })
        .filter((name) => fs.statSync(path.join(directory, 'package', name)).isFile())
        .sort()
        .map((name) => [name, fs.readFileSync(path.join(directory, 'package', name), 'utf8')]);
    const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'package/package.json'), 'utf8'));
    assert.equal(manifest.private, undefined);
    assert.equal(manifest.packageManager, undefined);
    assert.equal(manifest.dependencies['@fishgold/go-js'], undefined);
    assert.equal(manifest.exports['./createProvide'].import, './dist/createProvide.mjs');
    assert.equal(manifest.devDependencies, undefined);
    assert.equal(manifest.scripts, undefined);
    assert.ok(fs.existsSync(path.join(directory, 'package/docs/API.md')));
    assert.ok(fs.existsSync(path.join(directory, 'package/dist/createProvide.cjs')));
    assert.equal(fs.existsSync(path.join(directory, 'dist')), false);
    const expected = snapshot();
    const second = build(directory);
    assert.equal(second.status, 0, second.stderr);
    assert.deepEqual(snapshot(), expected);
    assert.deepEqual(remaining(directory), []);
  }));

test('builds exclude temporary directories at every source depth', () =>
  fixture((directory) => {
    const experiments = ['temp', '.tmp', 'util/temp', 'util/.tmp'];

    for (const relative of experiments) {
      const location = path.join(directory, 'src', relative, 'nested');
      fs.mkdirSync(location, { recursive: true });
      fs.writeFileSync(path.join(location, 'invalid.js'), 'export const = ;');
    }

    const result = build(directory);
    assert.equal(result.status, 0, result.stderr);

    for (const relative of experiments) {
      assert.equal(fs.existsSync(path.join(directory, 'package/src', relative)), false);
      assert.equal(fs.existsSync(path.join(directory, 'package/dist/modules', relative)), false);
      assert.equal(fs.existsSync(path.join(directory, 'src', relative, 'nested/invalid.js')), true);
    }
  }));

for (const expression of ['undefined', 'null', 'false', '0', "''"]) {
  test('a ' + expression + ' staging failure fails the build and preserves the previous package', () =>
    fixture((directory) => {
      const result = build(
        directory,
        `
        const fs = require('node:fs');
        const writeFile = fs.promises.writeFile;
        fs.promises.writeFile = async (file, ...args) => {
          if (String(file).includes('.go-react-build-')) throw ${expression};
          return writeFile(file, ...args);
        };
        require('node:module').syncBuiltinESMExports();
      `
      );
      assert.notEqual(result.status, 0, 'A build failure must not become success');
      previous(directory);
      assert.deepEqual(remaining(directory), []);
    })
  );
}

test('the private checkout blocks root packing and publication', () => {
  const manifest = require('../package.json');
  assert.equal(manifest.private, true);
  for (const field of ['exports', 'files', 'sideEffects', 'main', 'module']) assert.equal(manifest[field], undefined);
  for (const hook of ['prepack', 'prepublishOnly']) {
    assert.equal(manifest.scripts[hook], 'node scripts/root-package-guard.js');
  }
  const result = spawnSync(process.execPath, ['scripts/root-package-guard.js'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /npm run pack:package/);
});

test('a supplied missing archive fails without starting a build or pack', () =>
  fixture((directory) => {
    const result = spawnSync(process.execPath, ['scripts/verify.mjs', '--tarball', 'absent.tgz'], {
      cwd: directory, encoding: 'utf8'
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /absent\.tgz/);
    previous(directory);
    assert.deepEqual(remaining(directory), []);
  }));
