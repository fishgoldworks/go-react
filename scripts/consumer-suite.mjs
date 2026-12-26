// One public-contract setup for offline packed tests and the networked
// React-version matrix. Read examples from the installed archive, never src/dist.
import { copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export async function preparePublicContracts(repositoryRoot, consumerRoot) {
  let suites = 0;
  async function copyTests(relative = 'test') {
    for (const entry of await readdir(path.join(repositoryRoot, relative), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || (relative === 'test' && entry.name === 'source')) continue;
      const name = path.join(relative, entry.name);
      if (entry.isDirectory()) await copyTests(name);
      else if (entry.name.endsWith('.test.js')) {
        const destination = path.join(consumerRoot, name);
        await mkdir(path.dirname(destination), { recursive: true });
        await copyFile(path.join(repositoryRoot, name), destination);
        suites++;
      }
    }
  }
  await copyTests();
  await copyFile(path.join(repositoryRoot, 'babel.config.cjs'), path.join(consumerRoot, 'babel.config.cjs'));
  await mkdir(path.join(consumerRoot, 'docs'), { recursive: true });
  for (const file of ['README.md', 'docs/API.md']) {
    await copyFile(path.join(consumerRoot, 'node_modules/go-react', file), path.join(consumerRoot, file));
  }
  const config = {
    clearMocks: true,
    testEnvironment: 'jsdom',
    testMatch: ['<rootDir>/test/**/*.test.js'],
    transform: { '^.+\\.[jt]sx?$': 'babel-jest' },
    moduleNameMapper: { '^go-react$': '<rootDir>/node_modules/go-react/dist/index.cjs' },
    collectCoverage: false
  };
  await writeFile(path.join(consumerRoot, 'jest.config.cjs'), `// Test only the detached, installed package.\nmodule.exports = ${JSON.stringify(config, null, 2)};\n`);
  return suites;
}
