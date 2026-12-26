// Derive published names and source locations from the source barrel once.
import { readFile } from 'node:fs/promises';
import { parseSync } from '@babel/core';

export async function readPublicApi(root) {
  const source = await readFile(new URL('../src/named.js', root), 'utf8');
  const ast = parseSync(source, { babelrc: false, configFile: false, sourceType: 'module' });
  return ast.program.body.flatMap(node => {
    if (node.type !== 'ExportNamedDeclaration' || !node.source) {
      throw new Error('src/named.js must contain only explicit named re-exports.');
    }
    return node.specifiers.map(specifier => ({
      name: specifier.exported.name,
      imported: specifier.local.name,
      source: node.source.value,
      client: !node.source.value.startsWith('./util/')
    }));
  });
}
