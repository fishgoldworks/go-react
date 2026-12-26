import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { runPackageManager } from './package-manager.mjs';
import { readPublicApi } from './public-api.mjs';
import { root, packageRoot, consumerFiles, consumerManifest, expectedInventory } from './package-layout.mjs';

async function sourceFiles(directory = 'src') {
  return (
    await Promise.all(
      (await readdir(path.join(root, directory), { withFileTypes: true })).map((entry) => {
        if (entry.name.startsWith('.') || entry.name === 'temp') {
          return [];
        }

        const name = `${directory}/${entry.name}`;
        return entry.isDirectory()
          ? sourceFiles(name)
          : /\.(js|jsx)$/.test(name) && !/\.test\.(js|jsx)$/.test(name)
            ? [name]
            : [];
      })
    )
  )
    .flat()
    .sort();
}

// npm's archive consists of regular package files. Reject links and ambiguous
// paths rather than allowing installation to conceal unintended archive entries.
export function archiveFiles(bytes) {
  const tar = gunzipSync(bytes);
  const files = new Map();
  let terminated = false;
  const string = (offset, length) =>
    tar
      .subarray(offset, offset + length)
      .toString('utf8')
      .replace(/\0.*$/s, '');
  for (let offset = 0; offset + 512 <= tar.length;) {
    if (tar.subarray(offset, offset + 512).every((byte) => byte === 0)) {
      // npm continues after one zero block; accepting hidden later entries would
      // make the validated inventory differ from the files npm installs.
      assert.ok(tar.length - offset >= 1024, 'Incomplete tar end marker');
      assert.ok(
        tar.subarray(offset).every((byte) => byte === 0),
        'Unexpected data after tar end marker'
      );
      terminated = true;
      break;
    }
    const header = tar.subarray(offset, offset + 512);
    const checksum = parseInt(string(offset + 148, 8).trim(), 8);
    const actual = header.reduce((sum, byte, index) => sum + (index >= 148 && index < 156 ? 32 : byte), 0);
    assert.equal(actual, checksum, 'Invalid tar header checksum');
    const size = parseInt(string(offset + 124, 12).trim() || '0', 8);
    assert.ok(Number.isSafeInteger(size) && size >= 0 && offset + 512 + size <= tar.length, 'Invalid tar file size');
    const prefix = string(offset + 345, 155);
    const filename = (prefix ? prefix + '/' : '') + string(offset, 100);
    const type = string(offset + 156, 1);
    assert.ok(
      filename.startsWith('package/') && !filename.includes('\\') && !filename.split('/').includes('..'),
      `Unsafe archive path ${filename}`
    );
    // npm ignores a directory header's size; accepting a body here could hide
    // following file headers from our inventory while npm still installs them.
    if (type === '5') assert.equal(size, 0, 'Tar directory entries must have zero size');
    if (type !== '5') {
      assert.ok(type === '' || type === '0', `Unsupported archive entry ${filename} (${type})`);
      const relative = filename.slice('package/'.length);
      assert.ok(!files.has(relative), `Duplicate archive file ${relative}`);
      files.set(relative, tar.subarray(offset + 512, offset + 512 + size));
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  assert.ok(terminated, 'Missing or truncated tar end marker');
  assert.ok(files.size, 'Archive contains no package files');
  return files;
}

export async function validateArchive(archive) {
  const resolved = path.resolve(archive);
  assert.ok((await stat(resolved)).isFile(), `Tarball must be a file: ${resolved}`);
  const bytes = await readFile(resolved);
  const files = archiveFiles(bytes);
  const api = await readPublicApi(import.meta.url);
  const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const manifest = JSON.parse(files.get('package.json')?.toString('utf8') ?? 'null');
  assert.deepEqual(
    manifest,
    consumerManifest(metadata, api),
    'Consumer manifest must match canonical public metadata without development dependencies or hooks.'
  );
  const sources = await sourceFiles();
  const expected = expectedInventory(api, sources);
  for (const entry of Object.values(manifest.exports)) {
    for (const target of Object.values(entry)) {
      assert.ok(files.has(target.slice(2)), 'Package inventory missing an exported file: ' + target);
    }
  }
  assert.deepEqual(
    [...files.keys()].sort(),
    expected,
    'Package inventory must contain only runtime, source maps, source and consumer documentation.'
  );
  const normalise = (text) => text.replace(/\r\n?/g, '\n');
  for (const filename of [...consumerFiles, ...sources]) {
    assert.ok(
      normalise(files.get(filename).toString('utf8')) === normalise(await readFile(path.join(root, filename), 'utf8')),
      `Packaged canonical file differs from ${filename}`
    );
  }
  for (const [filename, content] of files) {
    if (!filename.endsWith('.map')) continue;
    const map = JSON.parse(content.toString('utf8'));
    assert.ok(
      Array.isArray(map.sources) && Array.isArray(map.sourcesContent),
      `Missing embedded source-map content: ${filename}`
    );
    assert.equal(map.sourcesContent.length, map.sources.length, `Incomplete source-map content: ${filename}`);
    for (let index = 0; index < map.sources.length; index++) {
      const source = path.posix.normalize(
        path.posix.join(path.posix.dirname(filename), map.sourceRoot || '', map.sources[index])
      );
      assert.ok(files.has(source), `Missing source-map source: ${source}`);
      assert.equal(typeof map.sourcesContent[index], 'string', `Missing embedded source-map source: ${source}`);
      assert.equal(
        normalise(map.sourcesContent[index]),
        normalise(files.get(source).toString('utf8')),
        `Source-map content differs from packaged source: ${source}`
      );
    }
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { tarball: resolved, sha256, bytes: bytes.length, files: files.size, manifest };
}

export async function packPackage(destination) {
  const directory = path.resolve(destination);
  await mkdir(directory, { recursive: true });
  const output = runPackageManager(
    'npm',
    ['pack', packageRoot, '--ignore-scripts', '--offline', '--json', '--pack-destination', directory],
    {
      cwd: root,
      env: { ...process.env, npm_config_update_notifier: 'false', npm_config_audit: 'false' }
    }
  );
  const packages = JSON.parse(output);
  assert.equal(packages.length, 1);
  const archive = path.join(directory, packages[0].filename);
  const record = await validateArchive(archive);
  await writeFile(archive + '.sha256', `${record.sha256}  ${path.basename(archive)}\n`);
  console.log(
    JSON.stringify({ tarball: record.tarball, sha256: record.sha256, files: record.files, bytes: record.bytes })
  );
  return archive;
}

export function tarballArgument(args = process.argv.slice(2)) {
  if (args.length !== 2 || args[0] !== '--tarball' || !args[1]) throw new Error('Usage: --tarball <candidate.tgz>');
  return path.resolve(args[1]);
}

export async function archiveForTest(destination) {
  if (process.argv.length === 2) return packPackage(destination);
  return (await validateArchive(tarballArgument())).tarball;
}
