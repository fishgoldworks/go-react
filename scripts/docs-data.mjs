import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export const anchorFor = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s/g, '-');

export async function readDocumentationApi() {
  const template = (await readFile(new URL('./API.template.md', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const entries = [
    ...template.matchAll(/<!-- api: (.+) -->\n\n### `([^`\n]+)`\n([\s\S]*?)(?=\n<!-- api: |\n## Shared behaviour|$)/g)
  ].map(([, json, heading, body]) => {
    const entry = JSON.parse(json);
    entry.description = body.trimStart().split('\n', 1)[0];
    assert.ok(entry.description, 'Missing description for ' + entry.name);
    assert.equal(entry.signature, heading, `Signature heading differs for ${entry.name}`);
    assert.ok(body.includes('**Examples**') && /```(?:javascript|jsx)\n/.test(body), `Missing example: ${entry.name}`);
    if (entry.type) {
      assert.ok(
        body.includes('**Parameters**') && body.includes('**Returns**'),
        `Incomplete callable reference: ${entry.name}`
      );
    } else assert.ok(body.includes('**Value**') || /Value \*\*/.test(body), `Missing property contract: ${entry.name}`);
    return { ...entry, anchor: anchorFor(heading) };
  });
  assert.equal(new Set(entries.map((entry) => entry.name)).size, entries.length, 'Duplicate API reference entries.');
  assert.equal(new Set(entries.map(entry => entry.anchor)).size, entries.length, 'Duplicate API anchor.');
  return { template, entries };
}

export const groupsFor = entries => [...new Set(entries.map(entry => entry.group))];

function formatReturn(entry) {
  if (!entry.type) return '';
  const escapeCell = text => text.replace(/\|/g, '\\|');
  const type = '**`' + escapeCell(entry.type) + '`**';
  const signature = entry.call ? ' — `' + escapeCell(entry.call) + '`' : '';
  const explanation = entry.returns.replace(/\b(undefined|null|true|false|asArray|eventContext|this\.context|Container)\b/g, '`$1`');
  return type + signature + '<br><br>' + explanation;
}

export function summaryFor(entries, reference = false) {
  const groups = groupsFor(entries);
  const navigation = groups.map(group => `[${group}](#${anchorFor(group)})`).join(' · ');
  const target = reference ? '' : 'docs/API.md';
  let id = 0;
  const tables = groups.map(group => {
    const members = entries.filter(entry => entry.group === group);
    const callable = members.some(entry => entry.type);
    const heading = reference ? `**${group}**` : `### ${group}`;
    const header = callable
      ? '| ID | API | Description | Returns |\n| --- | --- | --- | --- |'
      : '| ID | API | Description |\n| --- | --- | --- |';
    const rows = members.map(entry => {
      const link = `[\`${entry.signature}\`](${target}#${entry.anchor})`;
      const result = callable ? ' ' + (formatReturn(entry) || '—') + ' |' : '';
      return `| ${++id} | ${link} | ${entry.description} |${result}`;
    });
    return `${heading}\n\n${header}\n${rows.join('\n')}`;
  });
  return [navigation, ...tables].join('\n\n');
}
