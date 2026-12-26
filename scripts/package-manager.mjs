import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Use installed launchers rather than assuming Corepack and Node share a prefix.
// Windows npm-generated .cmd shims point to JS CLIs; execute those without a shell.
export function runPackageManager(name, args, options = {}) {
  let command = name;
  let parameters = args;
  const env = options.env ?? process.env;
  if (process.platform === 'win32') {
    const cli = { npm: 'node_modules/npm/bin/npm-cli.js', corepack: 'node_modules/corepack/dist/corepack.js' }[name];
    if (!cli) throw new Error('Unsupported package manager: ' + name);
    const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path');
    const directories = (env[pathKey] ?? '').split(path.delimiter).map(directory => directory.replace(/^"|"$/g, ''));
    const directory = directories.find(directory => existsSync(path.join(directory, name + '.cmd')) && existsSync(path.join(directory, cli)));
    if (!directory) throw new Error(`Cannot locate ${name}'s JavaScript CLI beside its PATH launcher. Install ${name} and add its bin directory to PATH.`);
    command = process.execPath;
    parameters = [path.join(directory, cli), ...args];
  }
  const result = spawnSync(command, parameters, { ...options, shell: false, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${name} ${args.join(' ')} failed (${result.status}):\n${result.stdout ?? ''}${result.stderr ?? ''}`);
  return result.stdout ?? '';
}
