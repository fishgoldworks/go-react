// Black-box equivalence classes for the exported API (source and dist).
import React, { createContext } from 'react';
import { createPortal } from 'react-dom';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import GoReact, * as api from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
test('the default import exposes every named value without a nested default', () => {
  const names = Object.keys(api).filter(name => name !== 'default');
  expect(GoReact).toBeDefined();
  expect(Object.keys(GoReact).sort()).toEqual(names.sort());
  for (const name of names) expect(GoReact[name]).toBe(api[name]);
});

const sourceConfig = (kind, source, sourceType) => kind === 'injector'
  ? api.createInjector({ dataSource: source, sourceType })
  : api.createEnhancer({ context: source, sourceType });

const descriptors = overrides => {
  const base = <span />;
  // Model the public React element interface without invoking warning getters.
  return Object.defineProperties({ $$typeof: base.$$typeof, type: 'span', props: {}, key: null }, overrides);
};

describe('source interpretation and decorator configuration', () => {
  test.each(['injector', 'enhancer'])('%s rejects an unknown sourceType before rendering', kind => {
    expect(() => sourceConfig(kind, {}, 'guess')).toThrow(TypeError);
  });
  test.each(['injector', 'enhancer'])('%s validates explicit context mode', kind => {
    expect(() => sourceConfig(kind, { Provider: {} }, 'context')).toThrow(TypeError);
  });
  test.each(['injector', 'enhancer'])('%s explicit static mode never probes a context brand', kind => {
    const source = { get $$typeof() { throw new Error('must not inspect'); } };
    let observed;
    const Wrapper = kind === 'injector'
      ? sourceConfig(kind, source, 'static')(() => null, 'data', data => { observed = data; return {}; })
      : api.createEnhancer({ context: source, sourceType: 'static', formatProps: (props, ctx) => { observed = ctx.context; return props; } })(() => null);
    render(<Wrapper />);
    expect(observed).toBe(source);
  });
  test.each(['injector', 'enhancer'])('%s respects a null provider value instead of its default', kind => {
    const Context = createContext({ default: true });
    let observed = 'unset';
    const Wrapper = kind === 'injector'
      ? sourceConfig(kind, Context, 'context')(() => null, 'value', value => { observed = value; return {}; })
      : api.createEnhancer({ context: Context, sourceType: 'context', formatProps: (props, ctx) => { observed = ctx.context; return props; } })(() => null);
    render(<Context.Provider value={null}><Wrapper /></Context.Provider>);
    expect(observed).toBeNull();
  });
  test('invalid decorator modes fail during factory creation', () => {
    expect(() => api.createDecorator({}, { mode: 'auto' })).toThrow(TypeError);
  });
  test('legacy decorator mappings must be callable', () => {
    expect(() => api.createDecorator({ frame: 'section' }, { mode: 'legacy' })).toThrow(TypeError);
  });
  test('null decorator options use component-mode defaults', () => {
    const Decorator = api.createDecorator({ frame: 'section' }, null);
    render(<Decorator frame={{ title: 'frame' }}>content</Decorator>);
    expect(screen.getByText('content').tagName).toBe('SECTION');
  });
});

describe('child structure, key/ref access and strict/deep matching', () => {
  test.each([new Set([1]), new Uint8Array([1, 2]), 1n, Symbol('item'), false, ''])('asArray wraps rather than flattens non-array %p', value => {
    const result = api.asArray(value);
    expect(result.length).toBe(1);
    expect(result[0]).toBe(value);
  });
  test('an existing sparse array keeps its identity and holes', () => {
    const values = new Array(3);
    expect(api.asArray(values)).toBe(values);
    expect(0 in api.asArray(values)).toBe(false);
  });
  test('depth-first traversal checks descendants before later siblings', () => {
    const inner = <span key="inner" title="match" />;
    const sibling = <span key="sibling" title="match" />;
    const parent = <section key="parent">{new Set([inner])}</section>;
    expect(api.findElementByProp([parent, sibling], 'title', 'match', { deep: true })).toBe(inner);
    expect(api.findElementsByProps([parent, sibling], { title: 'match' }, { deep: true })).toEqual([inner, sibling]);
    expect(api.findElementsByType([parent, sibling], 'span')).toEqual([sibling]);
  });
  test('fragments are searchable elements; deep mode also traverses their children', () => {
    const child = <span key="raw:key" />;
    const fragment = <>{child}</>;
    expect(api.findElementsByType(fragment, React.Fragment)).toEqual([fragment]);
    expect(api.findElementByProp(fragment, 'key', 'raw:key')).toBeUndefined();
    expect(api.findElementByProp(fragment, 'key', 'raw:key', { deep: true })).toBe(child);
  });
  test('searches never execute a component or enter a portal', () => {
    let rendered = 0;
    const Child = () => { rendered++; return <span title="hidden" />; };
    const portal = createPortal(<span title="hidden" />, document.createElement('div'));
    expect(api.findElementsByProps([<Child key="child" />, portal], { title: 'hidden' }, { deep: true })).toEqual([]);
    expect(rendered).toBe(0);
  });
  test('omitted values mean own-property presence, explicitly undefined means strict equality', () => {
    const absent = <span key="absent" />;
    const defined = <span key="defined" title={undefined} />;
    expect(api.findElementByProp([absent, defined], 'title')).toBe(defined);
    expect(api.findElementByProp([absent, defined], 'title', undefined)).toBe(absent);
  });
  test('property presence includes special keys and refs on element-like inputs', () => {
    const without = { props: {} };
    const withRef = { props: { ref: null }, type: 'span' };
    expect(api.findElementByProp([without, withRef], 'ref')).toBe(withRef);
    expect(api.findElementByProp([without], 'key')).toBeUndefined();
  });
  test.each([
    ['date', value => new Date(value)],
    ['map', value => new Map([['id', value]])],
    ['set', value => new Set([value])],
  ])('%s contents determine matches in prop searches and child filters', (_, make) => {
    const Label = ({ children }) => <span>{children}</span>;
    const first = <Label key="first" data={make(1)}>first</Label>;
    const second = <Label key="second" data={make(2)}>second</Label>;
    const props = { data: make(2) };
    const matches = api.findElementsByProps([first, second], props);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toBe(second);
    const view = render(<api.FilteredChildren filterByProps={props}>{first}{second}</api.FilteredChildren>);
    expect(view.container.textContent).toBe('second');
  });
  test('single-property search is reference-strict; multi-property search uses deep equality', () => {
    const element = <span data={{ nested: [1, 2] }} value={NaN} />;
    expect(api.findElementByProp(element, 'data', { nested: [1, 2] })).toBeUndefined();
    expect(api.findElementsByProps(element, { data: { nested: [1, 2] } })).toEqual([element]);
    expect(api.findElementByProp(element, 'value', NaN)).toBeUndefined();
  });
  test.each([null, undefined])('a missing type %p matches no elements', type => {
    expect(api.findElementsByType([<span key="s" />, { props: {} }], type)).toEqual([]);
  });
  test('empty props match every supplied element-like node, never primitives', () => {
    const first = <span />;
    const second = { type: 'custom', props: {} };
    expect(api.findElementsByProps([0, false, [first], new Set([second])], {})).toEqual([first, second]);
  });
  test('iterators are closed when a property getter fails during a search', () => {
    const trace = [];
    function* children() {
      try { yield { props: { get title() { throw new Error('getter'); } } }; }
      finally { trace.push('closed'); }
    }
    expect(() => api.findElementByProp(children(), 'title', 'x')).toThrow('getter');
    expect(trace).toEqual(['closed']);
  });
  test('keys and callback refs are returned without executing warning getters', () => {
    const ref = () => {};
    const element = <span key={12} ref={ref} />;
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(api.getElementPropValue(element, 'key')).toBe('12');
    expect(api.getElementPropValue(element, 'ref')).toBe(ref);
    expect(api.findElementsByProps(element, { key: '12', ref })).toEqual([element]);
    expect(errors.mock.calls.length).toBe(0);
  });
  test('safe element-level ref getters retain their receiver', () => {
    const ref = { current: null };
    const element = descriptors({ ref: { get() { return this === element ? ref : null; } } });
    expect(api.getElementPropValue(element, 'ref')).toBe(ref);
  });
  test('React warning accessors are skipped instead of called', () => {
    const warning = () => { throw new Error('warning getter must not be called'); };
    warning.isReactWarning = true;
    const element = descriptors({ ref: { get: warning } });
    expect(api.getElementPropValue(element, 'ref')).toBeUndefined();
  });
  test('prop collection is shallow and preserves missing/null values from valid elements', () => {
    const first = <span title={null} />;
    const second = <span />;
    expect(api.getElementPropValues([first, 'text', [first], second], 'title')).toEqual([null, undefined]);
  });
  test('FilteredChildren preserves direct-child indices through a combined predicate', () => {
    const indices = [];
    render(<api.FilteredChildren filter={(child, index) => { indices.push(index); return index > 0; }} filterByProps={{ title: 'yes' }}>
      {false}<span title="yes">kept</span><span title="no">removed</span>
    </api.FilteredChildren>);
    expect(indices).toEqual([0, 1, 2]);
    expect(screen.queryByText('removed')).toBeNull();
    expect(screen.getByText('kept')).toBeInTheDocument();
  });
});

describe('DOM prop and merge contracts', () => {
  test.each([undefined, null, 1, false, Symbol('id'), {}])('a malformed prop name %p is rejected', prop => {
    expect(api.isValidDomProp(prop, 'input')).toBe(false);
  });
  test.each([['viewBox', 'SVG'], ['checked', 'INPUT'], ['controls', 'AUDIO']])('tag matching is case-insensitive for %s on %s', (prop, tag) => {
    expect(api.isValidDomProp(prop, tag)).toBe(true);
  });
  test('prop picking ignores inherited/non-enumerable names without mutating the input', () => {
    const props = Object.create({ title: 'inherited' });
    Object.defineProperty(props, 'id', { value: 'hidden' });
    props['data-visible'] = 42;
    Object.freeze(props);
    expect(api.pickValidDomProps(props, 'div')).toEqual({ 'data-visible': 42 });
    expect(Object.getPrototypeOf(props).title).toBe('inherited');
  });
  test('custom component props are forwarded by identity, unlike fragment or host filtering', () => {
    const props = Object.freeze({ custom: 1, id: 'kept' });
    expect(api.pickElementProps(props, () => null)).toBe(props);
    expect(api.pickElementProps(props, React.Fragment)).toEqual({});
    expect(api.pickElementProps(props, 'div')).toEqual({ id: 'kept' });
  });
  test.each([undefined, null, false, 0, ''])('enhancer merge distinguishes undefined from explicit value %p', value => {
    let received;
    const source = Object.freeze({ title: 'default', value: 'default' });
    const Enhanced = api.createEnhancer()(props => { received = props; return null; }, undefined,
      { defaultProps: source, forcedProps: { value } });
    render(<Enhanced title={value} />);
    expect(received.title).toBe(value === undefined ? 'default' : value);
    expect(received.value).toBe(value === undefined ? 'default' : value);
    expect(source).toEqual({ title: 'default', value: 'default' });
  });
  test('enhancer merge is shallow, not a recursive style merge', () => {
    let received;
    const Enhanced = api.createEnhancer()(props => { received = props; return null; }, undefined,
      { defaultProps: { style: { padding: 1, margin: 2 } } });
    const style = { padding: 3 };
    render(<Enhanced style={style} />);
    expect(received.style).toBe(style);
    expect(received.style.margin).toBeUndefined();
  });
  test('a null/false result from a dynamic prop source adds no props', () => {
    let received;
    const Enhanced = api.createEnhancer()(props => { received = props; return null; }, undefined,
      { defaultProps: () => false, forcedProps: () => null });
    render(<Enhanced title="unchanged" />);
    expect(received.title).toBe('unchanged');
  });
  test('Container ref exposes its child helpers using actual rendered elements', () => {
    const ref = React.createRef();
    const first = <span key="first" id="a">a</span>;
    const second = <strong key="second" id="b">b</strong>;
    const children = [first, second];
    render(<api.Container ref={ref}>{children}</api.Container>);
    expect(ref.current.getChildAt(0)).toBe(first);
    expect(ref.current.getChildAt(-1)).toBeUndefined();
    expect(ref.current.getChildByKey('second')).toBe(second);
    expect(ref.current.getChildById('a')).toBe(first);
    expect(ref.current.getChildrenByType('strong')).toEqual([second]);
    expect(ref.current.getChildren()).toBe(children);
  });
});
