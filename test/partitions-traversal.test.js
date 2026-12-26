// Search partition matrix, bounded generated inputs, and element accessors.
// The recursive test oracle is independent of the library's iterator-stack code.
import React from 'react';
import { createPortal } from 'react-dom';
import {
  asArray, findElement, findElements, findElementByProp, findElementsByProps,
  findElementsByType, getElementPropValue, getElementPropValues,
} from 'go-react';

function captureThrown(run) {
  try { run(); return { threw: false }; }
  catch (error) { return { threw: true, error }; }
}

const searches = [
  ['first', (tree, predicate, options) => findElement(tree, predicate, options), undefined],
  ['all', (tree, predicate, options) => findElements(tree, predicate, options), []],
];

describe.each(searches)('predicate search %s partitions', (kind, search, empty) => {
  test.each([false, 0, '', NaN, undefined, null])('falsey predicate result %p is not a match', value => {
    const leaf = <span />;
    expect(search(leaf, () => value)).toEqual(empty);
  });

  test.each([true, 1, 'yes', {}])('truthy synchronous predicate result %p accepts the original element', value => {
    const leaf = <span key="literal:.$/" />;
    const result = search(leaf, () => value);
    expect(kind === 'first' ? result : result[0]).toBe(leaf);
    expect(leaf.key).toBe('literal:.$/');
  });

  test('missing props, callable children, strings and portals never reach the predicate', () => {
    const portal = createPortal(<span />, document.createElement('div'));
    const fn = () => { throw new Error('do not render'); }; fn.props = {};
    const seen = [];
    const result = search([fn, {}, { props: null }, { props: 1 }, { props: 'text' }, 'abc', 4n, Symbol('child'), portal], child => { seen.push(child); return true; }, { deep: true });
    expect(seen).toEqual([]); expect(result).toEqual(empty);
  });

  test('only deep:true enters element children; falsey and truthy non-booleans stay shallow', () => {
    const leaf = <i />; const parent = <section>{leaf}</section>;
    for (const deep of [undefined, null, false, 0, 1, 'true', {}]) {
      expect(search(parent, element => element === leaf, { deep })).toEqual(empty);
    }
    const result = search(parent, element => element === leaf, { deep: true });
    expect(kind === 'first' ? result : result[0]).toBe(leaf);
  });

  test('shallow traversal never evaluates a descendant children getter', () => {
    const props = { get children() { throw new Error('must remain lazy'); } };
    const parent = { type: 'structural', props };
    const seen = [];
    expect(search(parent, element => { seen.push(element); return false; })).toEqual(empty);
    expect(seen).toEqual([parent]);
  });

  test('element-like objects take precedence over their own iterable behavior', () => {
    const child = { type: 'record', props: {}, [Symbol.iterator]() { throw new Error('not a container'); } };
    const result = search(child, () => true);
    expect(kind === 'first' ? result : result[0]).toBe(child);
  });

  test('traversal and predicate errors preserve falsey thrown values while closing iterators', () => {
    for (const error of [undefined, null, false, 0, 'problem']) {
      let closed = 0;
      function* values() { try { yield <span />; yield <i />; } finally { closed++; throw new Error('secondary cleanup'); } }
      const result = captureThrown(() => search(values(), () => { throw error; }, { deep: true }));
      expect(result).toEqual({ threw: true, error }); expect(closed).toBe(1);
    }
  });

  test('an iterator factory exception closes enclosing generators', () => {
    let closed = 0; const error = Object.freeze(new Error('iterator factory'));
    const invalid = { [Symbol.iterator]() { throw error; } };
    function* parent() { try { yield invalid; } finally { closed++; } }
    expect(captureThrown(() => search(parent(), () => true))).toEqual({ threw: true, error });
    expect(closed).toBe(1);
  });

  test('an iterator value getter exception closes that iterator and the ancestor', () => {
    const closed = []; const error = new Error('value getter');
    const inner = { [Symbol.iterator]() { return {
      next() { return { done: false, get value() { throw error; } }; },
      return() { closed.push('inner'); return { done: true }; },
    }; } };
    function* outer() { try { yield inner; } finally { closed.push('outer'); } }
    expect(captureThrown(() => search(outer(), () => false))).toEqual({ threw: true, error });
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('iterator methods retain their receiver and an exhausted iterator is not closed again', () => {
    const leaf = <span />; const calls = [];
    const iterator = {
      index: 0,
      next() { calls.push(this); return this.index++ ? { done: true } : { done: false, value: leaf }; },
      return() { throw new Error('already exhausted'); },
    };
    expect(search({ [Symbol.iterator]() { return iterator; } }, () => false)).toEqual(empty);
    expect(calls).toEqual([iterator, iterator]);
  });
});

test('first match never reads children or later siblings after acceptance', () => {
  let continued = false; let closed = false;
  const first = { props: { get children() { throw new Error('must not inspect descendants'); } } };
  function* values() { try { yield first; continued = true; throw new Error('must not continue'); } finally { closed = true; } }
  expect(findElement(values(), () => true, { deep: true })).toBe(first);
  expect(continued).toBe(false); expect(closed).toBe(true);
});

test('finding all parent matches still traverses each descendant in preorder', () => {
  const a = <span key="a" />; const b = <span key="b" />;
  const parent = <React.Fragment>{[a, [b]]}</React.Fragment>;
  const indices = [];
  const matches = findElements(parent, (child, index) => { indices.push(index); return true; }, { deep: true });
  expect(matches).toEqual([parent, a, b]); expect(indices).toEqual([0, 1, 2]);
});

test('all five searches support deeply nested finite arrays without recursion overflow', () => {
  const leaf = <span id="leaf" />; let tree = leaf;
  for (let i = 0; i < 12000; i++) tree = [tree];
  expect(findElement(tree, () => true)).toBe(leaf);
  expect(findElements(tree, () => true)).toEqual([leaf]);
  expect(findElementByProp(tree, 'id', 'leaf')).toBe(leaf);
  expect(findElementsByProps(tree, { id: 'leaf' })).toEqual([leaf]);
  expect(findElementsByType(tree, 'span')).toEqual([leaf]);
});

// This generator only produces finite, acyclic values inside the documented domain.
// Reusing element references represents duplicate occurrences, not graph cycles.
function generatedTree(seed) {
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state; };
  const leaves = Array.from({ length: 5 }, (_, index) => React.createElement(index % 2 ? 'b' : 'span', { key: `raw:${seed}:${index}`, id: index }));
  function build(depth) {
    const n = random();
    if (depth === 0) return leaves[n % leaves.length];
    switch (n % 6) {
      case 0: return Object.freeze([build(depth - 1), null, false, 'text', build(depth - 1)]);
      case 1: return new Set([build(depth - 1), build(depth - 1)]);
      case 2: return React.createElement('section', { key: `p:${random()}`, id: random() % 5 }, build(depth - 1), build(depth - 1));
      case 3: return React.createElement(React.Fragment, { key: `f:${random()}` }, build(depth - 1));
      case 4: { const sparse = new Array(4); sparse[1] = build(depth - 1); sparse[3] = leaves[n % 5]; return Object.freeze(sparse); }
      default: return new Map([['entry', build(depth - 1)], ['other', build(depth - 1)]]);
    }
  }
  return Object.freeze([build(4), leaves[0], leaves[0]]);
}
function oracle(input, deep) {
  if (input == null || typeof input !== 'object') return [];
  if (Array.isArray(input)) return input.flatMap(child => oracle(child, deep));
  if (React.isValidElement(input)) return [input, ...(deep ? oracle(input.props.children, deep) : [])];
  if (typeof input[Symbol.iterator] === 'function') return Array.from(input).flatMap(child => oracle(child, deep));
  return [];
}

describe.each([false, true])('bounded generated child-tree laws (deep=%p)', deep => {
  test('64 fixed seeds agree with an independent traversal oracle across five public searches', () => {
    for (let seed = 1; seed <= 64; seed++) {
      const tree = generatedTree(seed); const expected = oracle(tree, deep);
      const indexed = [];
      const actual = findElements(tree, (element, index) => { indexed.push([element, index]); return true; }, { deep });
      expect(actual).toEqual(expected);
      for (let i = 0; i < expected.length; i++) { expect(actual[i]).toBe(expected[i]); expect(indexed[i]).toEqual([expected[i], i]); }
      expect(findElement(tree, () => true, { deep })).toBe(expected[0]);
      expect(findElementsByType(tree, 'span', { deep })).toEqual(expected.filter(node => node.type === 'span'));
      expect(findElementByProp(tree, 'id', 3, { deep })).toBe(expected.find(node => node.props.id === 3));
      expect(findElementsByProps(tree, { id: 2 }, { deep })).toEqual(expected.filter(node => node.props.id === 2));
      expect(findElements(tree, node => node.props.id === 2, { deep })).toEqual(expected.filter(node => node.props.id === 2));
      expect(findElements(tree, node => node === tree[1], { deep }).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('array and element-access partitions', () => {
  test.each([false, 0, -0, NaN, '', 2n, Symbol('scalar'), () => null, { a: 1 }])('asArray preserves a scalar %p by identity/value', value => {
    const actual = asArray(value);
    expect(actual).toHaveLength(1); expect(Object.is(actual[0], value)).toBe(true);
  });

  test('nullish calls return distinct mutable empty arrays and readonly arrays are untouched', () => {
    const first = asArray(null); const second = asArray(undefined);
    first.push('changed'); expect(second).toEqual([]);
    const sparse = new Array(3); sparse[2] = Object.freeze([1]); Object.freeze(sparse);
    expect(asArray(sparse)).toBe(sparse); expect(0 in sparse).toBe(false);
  });

  test('prop collection keeps missing/falsy values and ignores nested groups without flattening', () => {
    const values = [null, undefined, false, 0, '', NaN];
    const elements = values.map((value, index) => React.createElement('span', { key: index, value }));
    const result = getElementPropValues(Object.freeze([...elements, [<span value="nested" />], false, 'text']), 'value');
    expect(result).toHaveLength(values.length);
    result.forEach((value, index) => expect(Object.is(value, values[index])).toBe(true));
    expect(getElementPropValues(elements[0], 'missing')).toEqual([undefined]);
  });

  test('presence, strict comparison and equality filters intentionally differ for undefined and NaN', () => {
    const absent = <span />; const explicit = <span title={undefined} />; const nan = <span title={NaN} />;
    expect(findElementByProp([absent, explicit], 'title')).toBe(explicit);
    expect(findElementByProp([absent, explicit], 'title', undefined)).toBe(absent);
    expect(findElementByProp(nan, 'title', NaN)).toBeUndefined();
    // Equality implementation itself is external; this is its ordinary delegated NaN case.
    expect(findElementsByProps(nan, { title: NaN })).toEqual([nan]);
  });

  test('numeric React keys are read as strings and are not numerically coerced by strict search', () => {
    const child = <span key={12} />;
    expect(getElementPropValue(child, 'key')).toBe('12');
    expect(findElementByProp(child, 'key', 12)).toBeUndefined();
    expect(findElementByProp(child, 'key', '12')).toBe(child);
  });

  test('readonly inputs with special dictionary names retain their original properties', () => {
    const props = Object.create(null);
    Object.defineProperty(props, '__proto__', { value: 'data', enumerable: true });
    props.constructor = 'own'; props.hasOwnProperty = 'shadow'; Object.freeze(props);
    const structural = Object.freeze({ type: 'record', props });
    expect(findElementByProp(structural, '__proto__', 'data')).toBe(structural);
    expect(findElementsByProps(structural, { constructor: 'own', hasOwnProperty: 'shadow' })).toEqual([structural]);
    expect(getElementPropValue(structural, 'constructor')).toBeUndefined();
    expect(Object.getPrototypeOf(props)).toBeNull();
  });

  // Accessor fixtures retain a real element brand but are never rendered. They
  // model supported element representations; they do NOT claim a React 18 run.
  test('safe accessor getters preserve the props/element receiver and props ref wins', () => {
    const refs = { props: {}, element: {} }; const receivers = [];
    const props = { get ref() { receivers.push(this); return refs.props; } };
    const element = { ...React.createElement('input'), props, get ref() { receivers.push(this); return refs.element; } };
    expect(getElementPropValue(element, 'ref')).toBe(refs.props); expect(receivers).toEqual([props]);
    delete props.ref;
    expect(getElementPropValue(element, 'ref')).toBe(refs.element); expect(receivers[1]).toBe(element);
  });

  test('warning getters on both representations are skipped without invocation', () => {
    const warning = () => { throw new Error('React warning accessor must not execute'); }; warning.isReactWarning = true;
    const props = Object.defineProperty({}, 'ref', { get: warning });
    const element = { ...React.createElement('input'), props };
    Object.defineProperty(element, 'ref', { get: warning });
    expect(getElementPropValue(element, 'ref')).toBeUndefined();
  });

  test('an ordinary user ref getter failure propagates unchanged rather than being swallowed', () => {
    const error = new Error('user getter');
    const element = { ...React.createElement('input'), props: { get ref() { throw error; } } };
    expect(captureThrown(() => getElementPropValue(element, 'ref'))).toEqual({ threw: true, error });
  });
});
