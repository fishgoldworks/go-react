// Independent finite models, not copied traversal/merge implementations.
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import {
  findElement, findElements, findElementByProp, findElementsByProps, findElementsByType,
  createInjector, createEnhancer, FilteredChildren,
  asArray, pickElementProps, pickValidDomProps, isValidDomProp,
  getElementPropValue, getElementPropValues,
} from 'go-react';
afterEach(cleanup);

// Compute the expected order from the fixture DESCRIPTION, before creating any
// React elements/iterables. Traversal of library-produced results is not an oracle.
function fixtures(seed) {
  let state = seed >>> 0, id = 0;
  const choose = n => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state % n; };
  function descriptor(depth) {
    const kind = depth === 0 ? 0 : choose(7);
    if (kind === 0) return { kind: 'leaf', id: id++, match: choose(3) === 0 };
    if (kind === 1) return { kind: 'empty' };
    const children = Array.from({ length: choose(4) }, () => descriptor(depth - 1));
    return { kind: ['array', 'iterable', 'set', 'element', 'fragment'][kind - 2], id: id++, match: choose(4) === 0, children };
  }
  const description = { kind: 'array', children: Array.from({ length: 4 }, () => descriptor(4)) };
  const records = new Map();
  function materialize(d) {
    if (d.kind === 'empty') return [null, false, 'text', 0][choose(4)];
    const children = d.children?.map(materialize);
    if (d.kind === 'array') return Object.freeze(children);
    if (d.kind === 'set') return new Set(children);
    if (d.kind === 'iterable') return Object.freeze({ *[Symbol.iterator]() { yield* children; } });
    const type = d.kind === 'fragment' ? React.Fragment : d.match ? 'target' : 'other';
    const props = d.kind === 'fragment' ? { key: `key:${d.id}` } : { key: `key:${d.id}`, match: d.match };
    const element = React.createElement(type, props, ...(children ?? []));
    records.set(d.id, element); return element;
  }
  const tree = materialize(description);
  function oracle(d, deep, output = []) {
    if (['leaf', 'element', 'fragment'].includes(d.kind)) {
      output.push(records.get(d.id)); if (!deep) return output;
    }
    for (const item of d.children ?? []) oracle(item, deep, output);
    return output;
  }
  return { tree, expected: deep => oracle(description, deep) };
}

describe.each([false, true])('fixture-grammar oracle, deep=%s', deep => {
  // Independent bounded generated partitions, not exhaustive arbitrary trees.
  test.each([0, 1, 2, 3])('generated partition %s agrees across all five queries', partition => {
    for (let seed = 1 + partition * 40; seed <= (partition + 1) * 40; seed++) {
      const { tree, expected } = fixtures(seed);
      const encountered = expected(deep), wanted = encountered.filter(node => node.props.match === true);
      const indices = [];
      expect(findElements(tree, (element, index) => { indices.push(index); return true; }, { deep })).toEqual(encountered);
      expect(indices).toEqual(encountered.map((_, index) => index));
      expect(findElement(tree, node => node.props.match === true, { deep })).toBe(wanted[0]);
      expect(findElementByProp(tree, 'match', true, { deep })).toBe(wanted[0]);
      expect(findElementsByProps(tree, { match: true }, { deep })).toEqual(wanted);
      expect(findElementsByType(tree, 'target', { deep })).toEqual(encountered.filter(node => node.type === 'target'));
    }
  });
});

const values = [undefined, null, false, 0, '', NaN, 'text', Object.freeze({ token: 1 })];
const equalValue = (actual, expected) => expect(Object.is(actual, expected)).toBe(true);
test.each(['default', 'forced'])('single-prop merge oracle: %s values match across injector/enhancer', mode => {
  let fromInjector, fromEnhancer;
  const CaptureInjector = props => { fromInjector = props; return null; };
  const CaptureEnhancer = props => { fromEnhancer = props; return null; };
  for (const supplied of values) {
    const staticSource = { value: supplied };
    const I = createInjector({ dataSource: staticSource, overrideUserProps: { value: mode === 'forced' } })(CaptureInjector, ['value']);
    const E = createEnhancer()(CaptureEnhancer, null, { [mode === 'forced' ? 'forcedProps' : 'defaultProps']: staticSource });
    const view = render(<><I /><E /></>);
    for (const caller of values) {
      view.rerender(<><I value={caller} /><E value={caller} /></>);
      const preferred = mode === 'forced' ? supplied : caller;
      const fallback = mode === 'forced' ? caller : supplied;
      const expected = preferred === undefined ? fallback : preferred;
      equalValue(fromInjector.value, expected); equalValue(fromEnhancer.value, expected);
      equalValue(staticSource.value, supplied);
    }
    view.unmount();
  }
});

test('normalizing, filtering, collecting and forwarding preserve their distinct documented boundaries', () => {
  const a = <input key="a" title="a" />, b = <input key="b" title="b" />;
  const nested = Object.freeze([false, a, Object.freeze([b])]);
  expect(asArray(nested)).toBe(nested);
  expect(findElementsByType(nested, 'input')).toEqual([a, b]);
  expect(getElementPropValues(nested, 'title')).toEqual(['a']);
  const filtered = FilteredChildren({ children: nested, filterByType: 'input' });
  expect(filtered).toEqual([null, a, null]); expect(nested[1]).toBe(a);
  expect(getElementPropValue(b, 'key')).toBe('b');
  expect(pickElementProps({ title: 'b', appState: 1 }, React.Fragment)).toEqual({});
  const custom = () => null, props = Object.freeze({ title: 'b', appState: 1 });
  expect(pickElementProps(props, custom)).toBe(props);
  expect(pickElementProps(props, 'input')).toEqual(pickValidDomProps(props, 'input'));
});

test.each(['input', 'button', 'video', 'svg', 'div', 'custom-element'])('DOM picker %s consistently delegates to its stated allowlist', tag => {
  const names = ['id', 'title', 'className', 'data-value', 'aria-label', 'disabled', 'defaultChecked', 'controls', 'viewBox', 'onClick', 'children', 'key', 'appState'];
  const props = Object.fromEntries(names.map((name, index) => [name, index]));
  const inherited = Object.create({ className: 'inherited' });
  for (const name of names.filter(name => name !== 'className')) inherited[name] = props[name];
  const selected = pickValidDomProps(Object.freeze(inherited), tag);
  expect(Object.keys(selected)).toEqual(names.filter(name => name !== 'className' && isValidDomProp(name, tag)));
  for (const key of Object.keys(selected)) expect(selected[key]).toBe(props[key]);
  // This tests policy consistency, not the completeness of a browser DOM schema.
});

const searches = [
  ['first-predicate', (tree, options) => findElement(tree, node => node.props.id === 'target', options)],
  ['all-predicate', (tree, options) => findElements(tree, node => node.props.id === 'target', options)],
  ['first-prop', (tree, options) => findElementByProp(tree, 'id', 'target', options)],
  ['all-props', (tree, options) => findElementsByProps(tree, { id: 'target' }, options)],
  ['all-type', (tree, options) => findElementsByType(tree, 'target', options)],
];
test.each(searches)('%s closes nested live iterators after a matching getter failure and tolerates independent reentry', (_, search) => {
  const failure = Object.freeze({ name: 'primary' }), closed = [], nested = [];
  const bad = { get type() { throw failure; }, props: { get id() { throw failure; } } };
  function* stream(label, child) {
    try { yield child; yield <other />; }
    finally {
      closed.push(label);
      nested.push(findElementsByType([<span key={label} />], 'span')[0].key);
      throw new Error(`secondary:${label}`);
    }
  }
  let caught;
  try { search(stream('outer', stream('inner', bad)), { deep: true }); }
  catch (error) { caught = error; }
  expect(caught).toBe(failure); expect(closed).toEqual(['inner', 'outer']); expect(nested).toEqual(closed);
});
