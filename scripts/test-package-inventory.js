const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function fixture(run) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react-inventory-'));
  try {
    for (const name of [
      'scripts',
      'src',
      'package.json',
      'README.md',
      'docs/API.md',
      'LICENSE.md',
      'CHANGELOG.md'
    ]) {
      fs.mkdirSync(path.dirname(path.join(directory, name)), { recursive: true });
      fs.cpSync(path.join(root, name), path.join(directory, name), { recursive: true });
    }
    fs.cpSync(path.join(root, 'package'), path.join(directory, 'package'), {
      recursive: true
    });
    fs.symlinkSync(
      path.join(root, 'node_modules'),
      path.join(directory, 'node_modules'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    const pack = () =>
      spawnSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "import { packPackage } from './scripts/package-archive.mjs'; await packPackage(process.cwd());"
        ],
        {
          cwd: directory,
          encoding: 'utf8',
          timeout: 30000
        }
      );
    run(directory, pack);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test('package inventory accepts complete runtime files and source-map content', () =>
  fixture((directory, pack) => {
    for (const relative of ['temp', '.tmp', 'util/temp', 'util/.tmp']) {
      const location = path.join(directory, 'src', relative, 'nested');
      fs.mkdirSync(location, { recursive: true });
      fs.writeFileSync(path.join(location, 'experiment.js'), 'export const experiment = true;');
    }

    const result = pack();
    assert.equal(result.status, 0, result.stderr);
    const archive = fs.readdirSync(directory).find((name) => name.endsWith('.tgz'));
    const digest = fs.readFileSync(path.join(directory, archive + '.sha256'), 'utf8');
    assert.match(digest, /^[a-f0-9]{64} {2}/);
    assert.equal(digest.slice(66), archive + '\n');
  }));
for (const file of ['dist/stale-debug.log', 'src/accidental.test.js']) {
  test(`package inventory rejects ${file}`, () =>
    fixture((directory, pack) => {
      fs.writeFileSync(path.join(directory, 'package', file), 'unintended package content');
      const result = pack();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Package inventory/);
    }));
}

test('package inventory rejects missing advertised entry points', () =>
  fixture((directory, pack) => {
    fs.unlinkSync(path.join(directory, 'package/dist/asArray.mjs'));
    const result = pack();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Package inventory/);
  }));

test('package inventory rejects corrupted embedded source-map text', () =>
  fixture((directory, pack) => {
    const filename = path.join(directory, 'package/dist/modules/util/asArray.cjs.map');
    const map = JSON.parse(fs.readFileSync(filename, 'utf8'));
    map.sourcesContent[0] += '\n// mismatched embedded source\n';
    fs.writeFileSync(filename, JSON.stringify(map));
    const result = pack();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Source-map content differs from packaged source/);
  }));

test('package inventory rejects stale consumer documentation', () =>
  fixture((directory, pack) => {
    fs.appendFileSync(path.join(directory, 'package/docs/API.md'), '\nStale consumer reference.\n');
    const result = pack();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Packaged canonical file differs from docs\/API.md/);
  }));

test('package inventory rejects repository tooling in the consumer manifest', () =>
  fixture((directory, pack) => {
    const filename = path.join(directory, 'package/package.json');
    const metadata = JSON.parse(fs.readFileSync(filename, 'utf8'));
    metadata.scripts = { prepack: 'node ../scripts/verify.mjs' };
    fs.writeFileSync(filename, JSON.stringify(metadata));
    const result = pack();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Consumer manifest/);
  }));

test('package source-map and canonical text checks accept CRLF source files', () =>
  fixture((directory, pack) => {
    const filename = path.join(directory, 'package/src/util/asArray.js');
    fs.writeFileSync(filename, fs.readFileSync(filename, 'utf8').replace(/\r\n?/g, '\n').replace(/\n/g, '\r\n'));
    const result = pack();
    assert.equal(result.status, 0, result.stderr);
  }));

test('package inventory rejects a candidate with stale canonical source', () =>
  fixture((directory, pack) => {
    fs.appendFileSync(path.join(directory, 'package/src/util/asArray.js'), '\n// stale source\n');
    const result = pack();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Packaged canonical file differs from src\/util\/asArray.js/);
  }));
