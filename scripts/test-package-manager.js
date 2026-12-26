const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

for (const name of ['npm', 'corepack']) {
  test(`${name} follows PATH into a separate installation prefix and preserves literal arguments`, async () => {
    const { runPackageManager } = await import('./package-manager.mjs');
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-react launcher '));
    try {
      const script = '#!/usr/bin/env node\nconsole.log(JSON.stringify(process.argv.slice(2)));\n';
      if (process.platform === 'win32') {
        fs.writeFileSync(path.join(directory, name + '.cmd'), '@echo off\r\n');
        const cli = path.join(directory, name === 'npm' ? 'node_modules/npm/bin/npm-cli.js' : 'node_modules/corepack/dist/corepack.js');
        fs.mkdirSync(path.dirname(cli), { recursive: true });
        fs.writeFileSync(cli, script);
      } else {
        fs.writeFileSync(path.join(directory, name), script, { mode: 0o755 });
      }
      const env = { ...process.env };
      const key = Object.keys(env).find(key => key.toLowerCase() === 'path') ?? 'PATH';
      env[key] = directory + path.delimiter + (env[key] ?? '');
      const args = ['path with spaces', '$(not-a-command)', 'a&b', 'quotes"stay'];
      assert.deepEqual(JSON.parse(runPackageManager(name, args, { env })), args);
    } finally { fs.rmSync(directory, { recursive: true, force: true }); }
  });
}
