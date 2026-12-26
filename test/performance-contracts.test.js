// Behavioural guardrails for performance changes. These intentionally pass
// before optimization too; timing lives in benchmarks/, never in correctness CI.
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import {
  findElement, findElements, findElementByProp, findElementsByProps, findElementsByType,
  createEnhancer, createInjector, Container,
} from 'go-react';

afterEach(() => cleanup());
const searches = [
  ['predicate-first', (tree, options) => findElement(tree, child => child.props.id === 'target', options)],
  ['predicate-all', (tree, options) => findElements(tree, child => child.props.id === 'target', options)],
  ['prop-first', (tree, options) => findElementByProp(tree, 'id', 'target', options)],
  ['props-all', (tree, options) => findElementsByProps(tree, { id: 'target' }, options)],
  ['type-all', (tree, options) => findElementsByType(tree, 'target', options)],
];
const list = value => value === undefined ? [] : Array.isArray(value) ? value : [value];
const thrown = run => { try { run(); return { failed: false }; } catch (error) { return { failed: true, error }; } };

describe.each(searches)('performance traversal guardrail: %s', (kind, search) => {
  test('array-specific iterator is respected and captures its method and receiver', () => {
    const wanted = <target id="target" />;
    const input = [<span id="wrong" />]; const seen = [];
    Object.defineProperty(input, Symbol.iterator, { get() {
      seen.push('factory');
      return function factory() {
        expect(this).toBe(input); let count = 0;
        return { get next() { seen.push('next'); return function next() { return count++ ? { done: true } : { value: wanted, done: false }; }; }, return() { seen.push('return'); return { done: true }; } };
      };
    } });
    expect(list(search(input))).toEqual([wanted]);
    expect(seen.filter(value => value === 'factory')).toHaveLength(1);
    expect(seen.filter(value => value === 'next')).toHaveLength(1);
    expect(seen.includes('return')).toBe(kind.endsWith('first'));
  });

  test('a nested search inside a next method does not corrupt the outer stack', () => {
    const wanted = <target id="target" />; let nestedResult; let count = 0;
    const iterable = { [Symbol.iterator]() { return { next() {
      if (count++) return { done: true };
      nestedResult = findElementsByType([[<span key="nested" />]], 'span');
      return { done: false, value: wanted };
    } }; } };
    expect(list(search(iterable))).toEqual([wanted]);
    expect(nestedResult).toHaveLength(1); expect(nestedResult[0].key).toBe('nested');
  });

  test('deep child getters are evaluated after matching and not cached across searches', () => {
    const wanted = <target id="target" />; let calls = 0;
    const parent = { type: 'other', props: { id: 'other', get children() { calls++; return calls <= 2 ? wanted : null; } } };
    expect(list(search(parent, { deep: true }))).toEqual([wanted]);
    expect(calls).toBe(2); // Null check then actual descendant read: existing contract.
    expect(list(search(parent, { deep: true }))).toEqual([]);
    expect(calls).toBe(3);
  });

  test('a throwing done getter closes the acquired iterator without reading value', () => {
    const failure = new Error('done'); let closed = 0; let values = 0;
    const tree = { [Symbol.iterator]() { return { next() { return { get done() { throw failure; }, get value() { values++; return <target id="target" />; } }; }, return() { closed++; throw new Error('secondary'); } }; } };
    expect(thrown(() => search(tree))).toEqual({ failed: true, error: failure });
    expect(values).toBe(0); expect(closed).toBe(1);
  });
});

test.each([undefined, null, false, 0, '', Symbol('error')])('visitor failure %p wins over nested cleanup errors', error => {
  const closed = []; const visited = [];
  function* inner() { try { yield <span />; yield <i />; } finally { closed.push('inner'); throw new Error('close inner'); } }
  function* outer() { try { yield inner(); yield <b />; } finally { closed.push('outer'); throw new Error('close outer'); } }
  expect(thrown(() => findElements(outer(), child => { visited.push(child.type); throw error; }))).toEqual({ failed: true, error });
  expect(closed).toEqual(['inner', 'outer']); expect(visited).toEqual(['span']);
});

test('predicate edits the array while traversing; later visits follow native live iteration', () => {
  const first = <span key="first" />; const added = <i key="added" />;
  const input = [first]; const seen = [];
  const output = findElements(input, (child, index) => {
    seen.push([child, index]); if (index === 0) input.push(added); return true;
  });
  expect(output).toEqual([first, added]); expect(seen).toEqual([[first, 0], [added, 1]]);
});

test('nested predicate searches have independent indices and matching stops remain local', () => {
  const children = [<span key="a" />, [<span key="b" />]]; const indices = [];
  const found = findElements(children, (child, index) => {
    indices.push(index);
    expect(findElement([child], (_, innerIndex) => innerIndex === 0)).toBe(child);
    return true;
  });
  expect(found).toEqual([children[0], children[1][0]]); expect(indices).toEqual([0, 1]);
});

test('an accepted first match does not inspect malformed descendants', () => {
  const child = { props: { get children() { throw new Error('do not descend'); } } };
  expect(findElement(child, () => 'truthy', { deep: true })).toBe(child);
});

test('injector policy reads mapped getters in selection order and retains exact key precedence', () => {
  const trace = []; const mapped = {};
  for (const key of ['a', 'b', 'c', 'd']) Object.defineProperty(mapped, key, { enumerable: true, get() { trace.push('value:' + key); return { a: 1, b: 2, c: undefined, d: null }[key]; } });
  const policy = {};
  for (const key of ['a', 'b', 'c', 'd']) Object.defineProperty(policy, key, { enumerable: true, get() { trace.push('policy:' + key); return key !== 'b'; } });
  let actual;
  const Wrapped = createInjector({ map: () => mapped, overrideUserProps: policy })(props => { actual = props; return null; });
  render(<Wrapped a={100} b={200} c={300} d={400} />);
  expect(trace).toEqual(['policy:a','value:a','policy:b','value:b','policy:c','value:c','policy:d','value:d']);
  expect(actual).toEqual({ b: 200, a: 1, c: 300, d: null });
  expect(Object.keys(actual)).toEqual(['b', 'a', 'c', 'd']);
});

test.each([false, true])('injector dictionary keeps forced=%p undefined keys out of insertion order', forced => {
  let actual;
  const Wrapped = createInjector({ map: () => ({ z: undefined, a: 1, c: 2 }), overrideUserProps: { z: forced, a: false, c: true } })(props => { actual = props; return null; });
  render(<Wrapped b={3} z={4} />);
  expect(Object.keys(actual)).toEqual(['a','b','z','c']); expect(actual).toEqual({ a:1,b:3,z:4,c:2 });
});

test('injector does not cache mutable policy or mapped data between renders', () => {
  let actual; const data = { count: 1 }; const policy = { count: false };
  const Wrapped = createInjector({ map: () => data, overrideUserProps: policy })(props => { actual = props; return null; });
  const view = render(<Wrapped count={2} />); expect(actual.count).toBe(2);
  policy.count = true; data.count = 3; view.rerender(<Wrapped count={2} />); expect(actual.count).toBe(3);
});

test.each([{}, Object.create(null)])('injector own-value merge is prototype-safe with dictionary %p', data => {
  Object.defineProperty(data, '__proto__', { enumerable: true, value: 'data' }); data.constructor = 'own'; data.toString = 'method';
  let captured;
  const policy = Object.create({ toString: true }); policy.constructor = true;
  const Wrapped = createInjector({ map: () => data, overrideUserProps: policy })(props => { captured = props; return null; });
  render(<Wrapped constructor="caller" toString="caller" />);
  expect(captured.constructor).toBe('own'); expect(captured.toString).toBe('caller');
  expect(Object.getPrototypeOf(captured)).toBe(Object.prototype);
  expect(Object.prototype.hasOwnProperty.call(data, '__proto__')).toBe(true);
});

test('enhancer prop sources evaluate once per configured stage and retain immutable children and key', () => {
  const trace = []; const child = <input key="stable" title="caller" defaultValue="original" />; let captured;
  const source = name => (props) => { trace.push(name + ':' + props.title); return Object.freeze({ title: name, key: 'ignored', zero: 0 }); };
  const Enhanced = createEnhancer({
    context: { entry: { defaultChildProps: source('source default'), forcedChildProps: source('source forced') } },
    formatOutput: element => { captured = element.props.children; return element; },
  })(({ children }) => children, 'entry', { defaultChildProps: source('option default'), forcedChildProps: source('option forced') });
  const view = render(<Enhanced>{child}</Enhanced>);
  expect(trace).toEqual(['option default:caller','source default:caller','source forced:caller','option forced:caller']);
  expect(captured.key).toBe('stable'); expect(captured.props.title).toBe('option forced'); expect(child.props.title).toBe('caller');
  const node = view.container.querySelector('input'); node.value = 'edited';
  view.rerender(<Enhanced>{child}</Enhanced>); expect(view.container.querySelector('input')).toBe(node); expect(node.value).toBe('edited');
});

test('enhancer still snapshots child props when enhancement availability changes during a call', () => {
  let reads = 0; const options = { get defaultChildProps() { return reads++ === 0 ? { title: 'unused' } : null; } };
  let captured; const child = <span key="raw" title="original" />;
  const Enhanced = createEnhancer({ formatOutput: output => { captured = output.props.children; return output; } })(({children})=>children, undefined, options);
  render(<Enhanced>{child}</Enhanced>);
  expect(captured).not.toBe(child); expect(captured.key).toBe('raw'); expect(captured.props.title).toBe('original');
  expect(child.props.title).toBe('original');
});

test.each(['div', 'input', 'svg'])('Container %s removes lifecycle props without mutating source snapshots', as => {
  const rootProps = Object.freeze({ onMount() {}, onUnmount() {}, onUpdate() {}, eventContext: {}, title:'base', custom:'escape' });
  const input = Object.freeze({ as, rootProps, title:'caller', children: 'child' });
  const instance = new Container(input); const element = instance.render();
  expect(element.type).toBe(as); expect(element.props.title).toBe('caller'); expect(element.props.custom).toBe('escape');
  for (const key of ['onMount','onUnmount','onUpdate','eventContext']) expect(Object.prototype.hasOwnProperty.call(element.props,key)).toBe(false);
  expect(rootProps.onMount).toBeInstanceOf(Function); expect(input.rootProps).toBe(rootProps);
});

// Pin each individual cleanup field so the fast-path OR cannot omit one.
test.each(['onMount', 'onUnmount', 'onUpdate', 'eventContext'].flatMap(name => [[name, false], [name, true]]))('Container removes solitary %s (rootProps=%p) and leaves unrelated props intact', (name, useRootProps) => {
  const fields = Object.freeze({ [name]: name === 'eventContext' ? {} : () => {} });
  const props = Object.freeze({ as: 'div', ...(useRootProps ? { rootProps: fields } : fields), id: 'host' });
  const output = new Container(props).render();
  expect(output.props.id).toBe('host'); expect(Object.prototype.hasOwnProperty.call(output.props, name)).toBe(false);
  expect(Object.prototype.hasOwnProperty.call(fields, name)).toBe(true);
});
