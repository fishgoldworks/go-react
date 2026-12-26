// Keep a deliberately never-ending malformed iterator out of the Jest process.
// The timeout is a regression guard, not a claim about a supported infinite input.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('all five built search entry points reject an endless stream of primitive step results', () => {
  const entry = path.resolve(__dirname, '../package/dist/index.cjs');
  const code = `
    const assert = require('node:assert/strict');
    const api = require(${JSON.stringify(entry)});
    const searches = [
      value => api.findElement(value, () => true),
      value => api.findElements(value, () => true),
      value => api.findElementByProp(value, 'id', 'target'),
      value => api.findElementsByProps(value, { id: 'target' }),
      value => api.findElementsByType(value, 'span'),
    ];
    for (const search of searches) {
      let steps = 0; let closed = 0;
      const iterable = { [Symbol.iterator]() { return {
        next() { steps++; return 1; },
        return() { closed++; return { done: true }; },
      }; } };
      assert.throws(() => search(iterable), TypeError);
      assert.equal(steps, 1);
      assert.equal(closed, 1);
    }
    console.log('All five malformed streams rejected after one step and one cleanup.');
  `;
  const result = spawnSync(process.execPath, ['-e', code], { timeout: 5000, encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /All five malformed streams rejected/);
});
