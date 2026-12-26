import React from 'react';
import { jsx } from 'react/jsx-runtime';
import { EventEmitter } from 'events';
import { act, cleanup, render } from '@testing-library/react';
import { createProvide } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });

function observer() {
  const renders = [];
  function Component(props) {
    renders.push(props);
    return <output>{props.label}</output>;
  }
  return { Component, renders, props: () => renders[renders.length - 1] };
}

function expectRenderError(element, error) {
  // React reports intentionally thrown render errors before propagating them.
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let caught;
  try { render(element); } catch (failure) { caught = failure; }
  expect(caught).toBe(error);
}

test('injects selected object dependencies while leaving function values as data', () => {
  const action = jest.fn();
  const source = { dep1: 'one', dep2: action, unselected: 'hidden', resolve: false };
  const seen = observer();
  const Provided = createProvide({ dataSource: source })(seen.Component, ['dep1', 'dep2', 'missing']);
  render(<Provided caller="own" />);
  expect(seen.props()).toEqual({ dep1: 'one', dep2: action, caller: 'own' });
  expect(action).not.toHaveBeenCalled();
});

test('reads resolve once per selected key and preserves private-field receiver binding', () => {
  let reads = 0;
  const calls = [];
  const action = jest.fn();
  class Registry {
    #values = new Map([['dep1', 'resolved'], ['action', action]]);
    get resolve() {
      reads++;
      return function (key) {
        calls.push(key);
        return this.#values.get(key);
      };
    }
  }
  const source = new Registry();
  Object.defineProperty(source, 'missing', { get() { throw new Error('must not fall back'); } });
  const seen = observer();
  const Provided = createProvide({ dataSource: source })(seen.Component, ['dep1', 'action', 'missing']);
  render(<Provided />);
  expect(seen.props()).toEqual({ dep1: 'resolved', action });
  expect(calls).toEqual(['dep1', 'action', 'missing']);
  expect(reads).toBe(3);
  expect(action).not.toHaveBeenCalled();
});

test.each([undefined, null])('missing source %s produces no selected props', dataSource => {
  const seen = observer();
  const Provided = createProvide({ dataSource })(seen.Component, ['missing']);
  render(<Provided />);
  expect(seen.props()).toEqual({});
});

test('custom getter receives the real injection context and replaces resolver lookup', () => {
  const source = { resolve() { throw new Error('custom getter should replace resolution'); } };
  const seen = observer();
  const metadata = { feature: 'account' };
  let context;
  const get = (dataSource, key, ctx) => {
    expect(dataSource).toBe(source);
    expect(key).toBe('dep1');
    context = ctx;
    return ctx.props.input;
  };
  const Provided = createProvide({ dataSource: source, get })(seen.Component, ['dep1'], undefined, metadata);
  render(<Provided input="caller" />);
  expect(seen.props().dep1).toBe('caller');
  expect(context).toMatchObject({ Component: seen.Component, Wrapper: Provided, options: metadata, get });
  expect(typeof context.forceUpdate).toBe('function');
});

test.each(['getter', 'resolver', 'mapper', 'override'])('%s failures propagate unchanged even with visible props overridden', stage => {
  const failure = new Error(stage);
  const seen = observer();
  const fail = () => { throw failure; };
  const override = jest.fn(() => ({ label: 'override' }));
  const provide = createProvide({
    dataSource: stage === 'resolver' ? { resolve: fail } : { label: 'source' },
    ...(stage === 'getter' ? { get: fail } : {}),
  });
  provide.overrides.set(seen.Component, stage === 'override' ? fail : override);
  const Provided = provide(seen.Component, ['label'], stage === 'mapper' ? fail : undefined);
  expectRenderError(<Provided label="caller" />, failure);
  expect(seen.renders).toHaveLength(0);
  if (stage !== 'override') expect(override).not.toHaveBeenCalled();
});

test.each(['auto', 'context'])('%s reads context values and follows source replacement', sourceType => {
  const Context = React.createContext({ label: 'default' });
  const seen = observer();
  const Provided = createProvide({ dataSource: Context, sourceType })(seen.Component, ['label']);
  const mounted = render(<Provided />);
  expect(seen.props().label).toBe('default');
  mounted.rerender(<Context.Provider value={{ label: 'first' }}><Provided /></Context.Provider>);
  expect(seen.props().label).toBe('first');
  mounted.rerender(<Context.Provider value={{ label: 'second' }}><Provided /></Context.Provider>);
  expect(seen.props().label).toBe('second');
});

test('static mode can inject a context object itself', () => {
  const Context = React.createContext('default');
  const seen = observer();
  const Provided = createProvide({ dataSource: Context, sourceType: 'static' })(seen.Component, 'services');
  render(<Context.Provider value="provider"><Provided /></Context.Provider>);
  expect(seen.props().services).toBe(Context);
});

test.each([['empty', [], {}], ['omitted', undefined, undefined]])('%s selection preserves mapper input and never resolves dependencies', (_name, keys, expected) => {
  const source = { resolve() { throw new Error('no keys selected'); } };
  const seen = observer();
  const mapper = jest.fn(() => ({ label: 'mapped' }));
  const provide = createProvide({ dataSource: source });
  const Plain = provide(seen.Component, keys);
  const Mapped = provide(seen.Component, keys, mapper);
  const mounted = render(<Plain caller="own" />);
  expect(seen.props()).toEqual({ caller: 'own' });
  mounted.rerender(<Mapped />);
  expect(mapper).toHaveBeenCalledTimes(1);
  expect(mapper.mock.calls[0][0]).toEqual(expected);
  expect(seen.props().label).toBe('mapped');
});

test.each(['positional', 'object'])('%s whole-source alias differs from selecting one dependency', form => {
  const source = { services: 'individual', resolve() { throw new Error('alias must not resolve'); } };
  const seen = observer();
  const provide = createProvide({ dataSource: source });
  const Provided = provide(seen.Component, form === 'object' ? { as: 'services' } : 'services');
  render(<Provided />);
  expect(seen.props()).toEqual({ services: source });
  const selected = observer();
  const Selected = createProvide({ dataSource: { services: 'individual' } })(selected.Component, ['services']);
  render(<Selected />);
  expect(selected.props()).toEqual({ services: 'individual' });
});

test.each([false, 0, '', null, undefined])('whole-source alias preserves %s through the defined-value merge', dataSource => {
  const seen = observer();
  const Provided = createProvide({ dataSource })(seen.Component, { as: 'services' });
  render(<Provided />);
  expect(seen.props()).toEqual(dataSource === undefined ? {} : { services: dataSource });
});

test.each(['positional', 'object'])('%s alias gives the local mapper original source identity once', form => {
  const source = { label: 'whole source' };
  const metadata = { feature: 'account' };
  const seen = observer();
  const mapper = jest.fn(values => ({ label: values.label }));
  const provide = createProvide({ dataSource: source });
  const Provided = form === 'object'
    ? provide(seen.Component, { as: 'services', map: mapper, metadata })
    : provide(seen.Component, 'services', mapper, metadata);
  render(<Provided />);
  expect(mapper).toHaveBeenCalledTimes(1);
  const [values, context] = mapper.mock.calls[0];
  expect(values).toBe(source);
  expect(context).toMatchObject({ keys: 'services', mapper, options: metadata, Component: seen.Component, Wrapper: Provided });
  expect(seen.props()).toEqual({ label: 'whole source' });
});

test.each([false, true])('factory map has precedence and explicitly calls local mapper only when requested (%s)', callLocal => {
  const seen = observer();
  const mapper = jest.fn(({ label }) => ({ label: `local ${label}` }));
  const map = jest.fn((values, context) => callLocal ? context.mapper(values, context) : { label: 'global' });
  const Provided = createProvide({ dataSource: { label: 'source' }, map })(seen.Component, ['label'], mapper);
  render(<Provided />);
  expect(seen.props().label).toBe(callLocal ? 'local source' : 'global');
  expect(map).toHaveBeenCalledTimes(1);
  expect(mapper).toHaveBeenCalledTimes(callLocal ? 1 : 0);
});

test.each([null, undefined])('nullish mapper result %s permits overrides and caller props', result => {
  const seen = observer();
  const provide = createProvide({ map: () => result });
  const Provided = provide(seen.Component);
  const mounted = render(<Provided caller="own" />);
  expect(seen.props()).toEqual({ caller: 'own' });
  provide.overrides.set(seen.Component, { label: 'override' });
  mounted.rerender(<Provided caller="own" />);
  expect(seen.props()).toEqual({ label: 'override', caller: 'own' });
});

test.each([null, [], 'bad', 0, false, () => {}])('rejects invalid factory options %s', options => {
  expect(() => createProvide(options)).toThrow(TypeError);
  expect(() => createProvide(options)).toThrow(/createProvide: options/);
});

test.each(['get', 'map', 'setup', 'cleanup'])('validates %s without rejecting omitted callbacks', name => {
  for (const value of [null, false, 'bad', {}, []]) {
    expect(() => createProvide({ [name]: value })).toThrow(TypeError);
    expect(() => createProvide({ [name]: value })).toThrow(new RegExp(`createProvide: ${name}`));
  }
  const seen = observer();
  const Provided = createProvide({ [name]: undefined })(seen.Component);
  render(<Provided label="caller" />);
  expect(seen.props()).toEqual({ label: 'caller' });
});

test.each([undefined, {}])('default options %s create independent usable factories', options => {
  const seen = observer();
  const provide = createProvide(options);
  const Provided = provide(seen.Component);
  render(<Provided label="caller" />);
  expect(seen.props().label).toBe('caller');
  expect(provide.overrides).toBeInstanceOf(WeakMap);
});

test('object overload validation and selection snapshot stay delegated to the injector', () => {
  const provide = createProvide({ dataSource: { label: 'selected', other: 'unselected' } });
  const seen = observer();
  for (const options of [{ select: ['label'], as: 'all' }, { select: [1] }, { select: Array(1) }, { as: 1 }, { extra: true }, { map: 1 }, { forwardRef: 'yes' }]) {
    expect(() => provide(seen.Component, options)).toThrow(/injector configuration/);
  }
  expect(() => provide(seen.Component, { select: [] }, () => ({}))).toThrow(/positional/);
  const options = { select: ['label'] };
  const Provided = provide(seen.Component, options);
  options.select[0] = 'other';
  render(<Provided />);
  expect(seen.props()).toEqual({ label: 'selected' });
});

test('overrides use original component identity, share wrappers and remain isolated per factory', () => {
  const seen = observer();
  const other = observer(); // Same display name, different component identity.
  const provide = createProvide({ dataSource: { label: 'source' } });
  const independent = createProvide({ dataSource: { label: 'independent' } });
  const First = provide(seen.Component, ['label']);
  const Second = provide(seen.Component, ['label']);
  const Other = provide(other.Component, ['label']);
  const Independent = independent(seen.Component, ['label']);
  provide.overrides.set(First, { label: 'wrong key' });
  const override = { label: 'shared' };
  provide.overrides.set(seen.Component, override);
  expect(provide.overrides.get(seen.Component)).toBe(override);
  render(<><First /><Second /><Other /><Independent /></>);
  expect(seen.renders.map(props => props.label)).toEqual(['shared', 'shared', 'independent']);
  expect(other.props().label).toBe('source');
  expect(independent.overrides.has(seen.Component)).toBe(false);
});

test('override changes and deletion are observed on later renders without notifying mounted components', () => {
  const seen = observer();
  const provide = createProvide({ dataSource: { label: 'source' } });
  const Provided = provide(seen.Component, ['label']);
  const mounted = render(<Provided />);
  const callback = jest.fn();
  provide.overrides.set(seen.Component, { label: 'override', onClick: callback });
  expect(seen.renders).toHaveLength(1);
  expect(mounted.container.textContent).toBe('source');
  mounted.rerender(<Provided />);
  expect(seen.props()).toEqual({ label: 'override', onClick: callback });
  expect(callback).not.toHaveBeenCalled();
  expect(provide.overrides.delete(seen.Component)).toBe(true);
  expect(seen.renders).toHaveLength(2);
  mounted.rerender(<Provided />);
  expect(seen.props()).toEqual({ label: 'source' });
});

test('override factory sees caller props, metadata and public wrapper after mapping', () => {
  const seen = observer();
  const order = [];
  const metadata = { feature: 'preview' };
  const provide = createProvide({ dataSource: { label: 'source' }, map(values) { order.push('map'); return values; } });
  const Provided = provide(seen.Component, { select: ['label'], metadata });
  const callback = jest.fn();
  provide.overrides.set(seen.Component, context => {
    order.push('override');
    expect(context).toMatchObject({ Component: seen.Component, Wrapper: Provided, options: metadata });
    return { label: context.props.previewLabel, onClick: callback };
  });
  render(<Provided previewLabel="preview" />);
  expect(order).toEqual(['map', 'override']);
  expect(seen.props().label).toBe('preview');
  expect(seen.props().onClick).toBe(callback);
  expect(callback).not.toHaveBeenCalled();
});

test.each([false, 0, '', null, undefined])('falsy override %s is ignored as an entry or factory result', value => {
  const seen = observer();
  const provide = createProvide({ dataSource: { label: 'source' } });
  const Provided = provide(seen.Component, ['label']);
  provide.overrides.set(seen.Component, value);
  const mounted = render(<Provided />);
  expect(seen.props().label).toBe('source');
  provide.overrides.set(seen.Component, () => value);
  mounted.rerender(<Provided />);
  expect(seen.props().label).toBe('source');
});

test('overrides map can be inspected and edited but cannot be replaced or deleted', () => {
  const provide = createProvide();
  const original = provide.overrides;
  expect(Object.getOwnPropertyDescriptor(provide, 'overrides')).toEqual({ value: original, enumerable: true, writable: false, configurable: false });
  expect(Object.keys(provide)).toContain('overrides');
  expect(Reflect.set(provide, 'overrides', new WeakMap())).toBe(false);
  expect(Reflect.deleteProperty(provide, 'overrides')).toBe(false);
  expect(provide.overrides).toBe(original);
});

test.each([
  [undefined, undefined, 'caller', 'caller'],
  [true, undefined, 'override', 'source'],
  [{ label: true }, undefined, 'override', 'caller'],
  [true, false, 'caller', 'caller'],
  [false, true, 'override', 'source'],
  [false, { label: true }, 'override', 'caller'],
])('factory policy %s and wrapper policy %s govern final caller precedence', (factoryPolicy, wrapperPolicy, label, other) => {
  const seen = observer();
  const provide = createProvide({ dataSource: { label: 'mapped', other: 'source' }, overrideUserProps: factoryPolicy });
  provide.overrides.set(seen.Component, { label: 'override' });
  const Provided = provide(seen.Component, { select: ['label', 'other'], overrideUserProps: wrapperPolicy });
  render(<Provided label="caller" other="caller" />);
  expect(seen.props()).toEqual({ label, other });
});

test.each([null, false, 0, ''])('defined falsy caller value %s wins over injection', value => {
  const seen = observer();
  const Provided = createProvide({ dataSource: { value: 'injected' } })(seen.Component, ['value']);
  render(<Provided value={value} />);
  expect(seen.props().value).toBe(value);
});

test('override-stage undefined erases mapped values but caller-stage undefined keeps defaults', () => {
  const seen = observer();
  const provide = createProvide({ dataSource: { label: 'mapped' } });
  const Provided = provide(seen.Component, ['label']);
  const mounted = render(<Provided label={undefined} />);
  expect(seen.props()).toEqual({ label: 'mapped' });
  provide.overrides.set(seen.Component, { label: undefined });
  mounted.rerender(<Provided label={undefined} />);
  expect(Object.prototype.hasOwnProperty.call(seen.props(), 'label')).toBe(false);
  mounted.rerender(<Provided label="caller" />);
  expect(seen.props()).toEqual({ label: 'caller' });
});

test('merges are shallow and immutable and render only own enumerable string props', () => {
  const symbol = Symbol('private');
  const nested = Object.freeze({ one: 1 });
  const replacement = Object.freeze({ two: 2 });
  const mapped = Object.assign(Object.create({ inherited: 'hidden' }), { nested, label: 'mapped', [symbol]: 'hidden' });
  Object.defineProperty(mapped, 'nonEnumerable', { value: 'hidden' });
  Object.freeze(mapped);
  const overrides = Object.freeze({ nested: replacement });
  const caller = Object.freeze({ label: 'caller' });
  const seen = observer();
  const provide = createProvide({ map: () => mapped });
  provide.overrides.set(seen.Component, overrides);
  const Provided = provide(seen.Component);
  render(<Provided {...caller} />);
  expect(seen.props()).toEqual({ nested: replacement, label: 'caller' });
  expect(seen.props().nested).toBe(replacement);
  expect(Object.getOwnPropertySymbols(seen.props())).toEqual([]);
  expect(mapped.nested).toBe(nested);
  expect(mapped.label).toBe('mapped');
  expect(overrides).toEqual({ nested: replacement });
  expect(caller).toEqual({ label: 'caller' });
});

test('prototype-named dependencies remain data before React and nested records are safe', () => {
  const marker = { unexpectedPrototype: true };
  const source = JSON.parse('{"__proto__":{"source":true},"constructor":"source constructor"}');
  const seen = observer();
  const provide = createProvide({ dataSource: source });
  const Provided = provide(seen.Component, ['__proto__', 'constructor'], values => {
    expect(Object.getPrototypeOf(values)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(values, '__proto__')).toBe(true);
    expect(values.__proto__).toEqual({ source: true });
    return { data: values, constructor: values.constructor };
  });
  const override = { ['__proto__']: marker, constructor: 'override constructor' };
  provide.overrides.set(seen.Component, override);
  render(<Provided />);
  expect(seen.props().data.__proto__).toEqual({ source: true });
  expect(Object.getPrototypeOf(seen.props().data)).toBe(Object.prototype);
  expect(seen.props().constructor).toBe('override constructor');
  // React 18's JSX prop copy treats top-level __proto__ differently from 19.
  const native = jsx(seen.Component, { ['__proto__']: marker }).props;
  expect(Object.getPrototypeOf(seen.props())).toBe(Object.getPrototypeOf(native));
  expect(Object.prototype.hasOwnProperty.call(seen.props(), '__proto__')).toBe(Object.prototype.hasOwnProperty.call(native, '__proto__'));
  expect(Object.prototype.unexpectedPrototype).toBeUndefined();
  expect(Object.getPrototypeOf(override)).toBe(Object.prototype);
});

test('application subscriptions update props, retain setup snapshots and dispose on source replacement', () => {
  const firstBus = new EventEmitter();
  const secondBus = new EventEmitter();
  const first = { state: { label: 'first' }, resolve(key) { return key === 'eventBus' ? firstBus : this[key]; } };
  const second = { state: { label: 'second' }, resolve(key) { return key === 'eventBus' ? secondBus : this[key]; } };
  const Context = React.createContext(first);
  const order = [];
  const setups = [];
  const cleanups = [];
  const seen = observer();
  const provide = createProvide({
    dataSource: Context,
    setup(context) {
      if (!Array.isArray(context.keys) || !context.keys.includes('state')) return;
      setups.push(context);
      order.push('setup');
      const bus = context.dataSource.resolve('eventBus');
      bus.on('stateUpdated', context.forceUpdate);
      return () => { order.push('dispose'); bus.off('stateUpdated', context.forceUpdate); };
    },
    cleanup(context) { order.push('cleanup'); cleanups.push(context); },
  });
  const Provided = provide(seen.Component, ['state'], ({ state }) => ({ label: state.label }));
  const tree = (source, caller) => <Context.Provider value={source}><Provided caller={caller} /></Context.Provider>;
  const mounted = render(tree(first, 'initial'));
  expect(firstBus.listenerCount('stateUpdated')).toBe(1);
  act(() => { first.state = { label: 'updated' }; firstBus.emit('stateUpdated'); });
  expect(seen.props().label).toBe('updated');
  mounted.rerender(tree(first, 'changed'));
  expect(setups).toHaveLength(1);
  expect(firstBus.listeners('stateUpdated')[0]).toBe(setups[0].forceUpdate);
  mounted.rerender(tree(second, 'replacement'));
  expect(order).toEqual(['setup', 'dispose', 'cleanup', 'setup']);
  expect(cleanups[0]).toBe(setups[0]);
  expect(cleanups[0].props.caller).toBe('initial');
  expect(firstBus.listenerCount('stateUpdated')).toBe(0);
  expect(secondBus.listenerCount('stateUpdated')).toBe(1);
  expect(seen.props().label).toBe('second');
  mounted.unmount();
  expect(order).toEqual(['setup', 'dispose', 'cleanup', 'setup', 'dispose', 'cleanup']);
  expect(cleanups[1]).toBe(setups[1]);
  expect(secondBus.listenerCount('stateUpdated')).toBe(0);
});

test('StrictMode balances setup/disposal/cleanup independently for each mounted instance', () => {
  const active = new Set();
  let setups = 0;
  let disposals = 0;
  let cleanups = 0;
  const provide = createProvide({
    setup({ forceUpdate }) {
      expect(active.has(forceUpdate)).toBe(false);
      active.add(forceUpdate);
      setups++;
      return () => { expect(active.delete(forceUpdate)).toBe(true); disposals++; };
    },
    cleanup({ forceUpdate }) { expect(active.has(forceUpdate)).toBe(false); cleanups++; },
  });
  const Provided = provide(observer().Component);
  const tree = second => <React.StrictMode><Provided key="first" />{second && <Provided key="second" />}</React.StrictMode>;
  const mounted = render(tree(true));
  expect(active.size).toBe(2);
  expect(setups - disposals).toBe(2);
  expect(setups).toBeGreaterThan(2);
  expect(cleanups).toBe(disposals);
  mounted.rerender(tree(false));
  expect(active.size).toBe(1);
  mounted.unmount();
  expect(active.size).toBe(0);
  expect(setups).toBe(disposals);
  expect(disposals).toBe(cleanups);
});

test('default forwarding reaches the wrapped ref and exposes the public wrapper in callbacks', () => {
  const Target = React.forwardRef((props, ref) => <input ref={ref} defaultValue={props.value} />);
  const ref = React.createRef();
  let context;
  const provide = createProvide({ dataSource: { value: 'injected' }, setup(ctx) { context = ctx; } });
  const Provided = provide(Target, ['value']);
  const mounted = render(<Provided ref={ref} />);
  expect(ref.current).toBe(mounted.container.querySelector('input'));
  expect(ref.current.value).toBe('injected');
  expect(context.Wrapper).toBe(Provided);
  expect(context.ref).toBe(ref);
  mounted.unmount();
  expect(ref.current).toBeNull();
});

test.each([[undefined, false], [false, undefined], [false, true]])('factory forwardRef %s honors per-wrapper override %s', (factoryForwardRef, wrapperForwardRef) => {
  const seen = observer();
  let context;
  const provide = createProvide({ forwardRef: factoryForwardRef, setup(ctx) { context = ctx; } });
  const Provided = provide(seen.Component, { forwardRef: wrapperForwardRef });
  render(<Provided label="rendered" />);
  expect(seen.props().label).toBe('rendered');
  expect(context.Wrapper).toBe(Provided);
  if (wrapperForwardRef === true) expect(Provided.$$typeof).toBe(Symbol.for('react.forward_ref'));
  else expect(typeof Provided).toBe('function');
});
