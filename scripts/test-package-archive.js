const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

function entry(name, content, type = '0') {
  const bytes = Buffer.from(content);
  const header = Buffer.alloc(512);
  header.write(name);
  for (const [offset, length, value] of [
    [100, 8, 420],
    [108, 8, 0],
    [116, 8, 0],
    [124, 12, bytes.length],
    [136, 12, 0]
  ]) {
    header.write(value.toString(8).padStart(length - 1, '0') + '\0', offset, length);
  }
  header.fill(32, 148, 156);
  header.write(type, 156);
  header.write('ustar\0', 257);
  header.write('00', 263);
  header.write(
    header
      .reduce((sum, byte) => sum + byte, 0)
      .toString(8)
      .padStart(6, '0') + '\0 ',
    148,
    8
  );
  const payload = Buffer.alloc(Math.ceil(bytes.length / 512) * 512);
  bytes.copy(payload);
  return Buffer.concat([header, payload]);
}

const original = entry('package/entry.js', 'module.exports = 42;\n');
const hidden = entry('package/unexpected-private.txt', 'hidden');
for (const [name, bytes] of [
  [
    'a directory body containing an unreviewed entry',
    Buffer.concat([original, entry('package/hidden/', hidden, '5'), Buffer.alloc(1024)])
  ],
  ['an entry after one zero block', Buffer.concat([original, Buffer.alloc(512), hidden, Buffer.alloc(1024)])],
  ['nonzero bytes after the end marker', Buffer.concat([original, Buffer.alloc(1024), Buffer.from('unexpected')])],
  ['a partial header after the end marker', Buffer.concat([original, Buffer.alloc(1024), hidden.subarray(0, 123)])],
  ['a partial header without an end marker', Buffer.concat([original, hidden.subarray(0, 123)])],
  ['a missing end marker', original],
  ['a single zero block at end of file', Buffer.concat([original, Buffer.alloc(512)])]
]) {
  test('archive parsing rejects ' + name, async () => {
    const { archiveFiles } = await import('./package-archive.mjs');
    assert.throws(() => archiveFiles(gzipSync(bytes)), /tar/i);
  });
}

test('empty tar directory entries preserve the following file inventory', async () => {
  const { archiveFiles } = await import('./package-archive.mjs');
  const files = archiveFiles(gzipSync(Buffer.concat([entry('package/empty/', '', '5'), original, Buffer.alloc(1024)])));
  assert.deepEqual([...files.keys()], ['entry.js']);
  assert.equal(files.get('entry.js').toString(), 'module.exports = 42;\n');
});

test('ordinary npm pack archives retain their complete file inventory and bytes', async () => {
  const { archiveFiles } = await import('./package-archive.mjs');
  const { runPackageManager } = await import('./package-manager.mjs');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'go-react-tar-reader-'));
  try {
    await fs.writeFile(
      path.join(directory, 'package.json'),
      JSON.stringify({ name: 'go-react-archive-fixture', version: '1.0.0', files: ['entry.js'] })
    );
    await fs.writeFile(path.join(directory, 'entry.js'), 'module.exports = 42;\n');
    const [packed] = JSON.parse(
      runPackageManager('npm', ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', directory], {
        cwd: directory
      })
    );
    const files = archiveFiles(await fs.readFile(path.join(directory, packed.filename)));
    assert.deepEqual([...files.keys()].sort(), ['entry.js', 'package.json']);
    assert.equal(files.get('entry.js').toString(), 'module.exports = 42;\n');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
