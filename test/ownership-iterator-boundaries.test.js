// Exercise rollback, protocol access, and context identity through public APIs.
import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { DynamicComponent, createInjector, createEnhancer, findElement, findElements } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const thrown = fn => {
  try { fn(); return { threw: false }; }
  catch (error) { return { threw: true, error }; }
};
function instance(id, controller) { return new DynamicComponent({ id, controller }); }

describe('controller transaction failures', () => {
  test.each([undefined, null, false, 0, 'rejected', new Error('rejected')])('keeps the accepted owner and exact thrown value %p', error => {
    const calls = []; let active;
    const controller = { setComponent(value) {
      calls.push(value?.props.id ?? null);
      if (value?.props.id === 'bad') throw error;
      active = value;
    } };
    const a = instance('a', controller); const bad = instance('bad', controller);
    a.componentDidMount();
    expect(thrown(() => bad.componentDidMount())).toEqual({ threw: true, error });
    bad.componentWillUnmount();
    expect(active).toBe(a);
    a.componentWillUnmount();
    expect(active).toBeNull(); expect(calls).toEqual(['a', 'bad', null]);
  });

  test('a chain of rejected replacements still permits the accepted owner to release once', () => {
    let active; let releases = 0;
    const controller = { setComponent(value) {
      if (value?.props.id.startsWith('bad')) throw new Error('reject');
      active = value; if (value === null) releases++;
    } };
    const a = instance('a', controller); a.componentDidMount();
    for (let i = 0; i < 4; i++) {
      const bad = instance(`bad-${i}`, controller);
      expect(() => bad.componentDidMount()).toThrow('reject'); bad.componentWillUnmount();
      expect(active).toBe(a);
    }
    a.componentWillUnmount(); a.componentWillUnmount();
    expect(active).toBeNull(); expect(releases).toBe(1);
  });

  test('nested failure rolls back both pending registrations to the live accepted owner', () => {
    let active; let nested; const outerError = new Error('outer'); const innerError = new Error('inner');
    const controller = { setComponent(value) {
      if (value?.props.id === 'outer') {
        expect(thrown(() => nested.componentDidMount())).toEqual({ threw: true, error: innerError });
        throw outerError;
      }
      if (value?.props.id === 'inner') throw innerError;
      active = value;
    } };
    const a = instance('a', controller); const outer = instance('outer', controller);
    nested = instance('inner', controller); a.componentDidMount();
    expect(thrown(() => outer.componentDidMount())).toEqual({ threw: true, error: outerError });
    outer.componentWillUnmount(); nested.componentWillUnmount(); a.componentWillUnmount();
    expect(active).toBeNull();
  });

  test('a newer successful reentrant owner survives the failed outer registration', () => {
    let active; let newest; const error = new Error('outer');
    const controller = { setComponent(value) {
      if (value?.props.id === 'bad') { newest.componentDidMount(); throw error; }
      active = value;
    } };
    const a = instance('a', controller); const bad = instance('bad', controller); newest = instance('newest', controller);
    a.componentDidMount();
    expect(thrown(() => bad.componentDidMount())).toEqual({ threw: true, error });
    expect(active).toBe(newest);
    bad.componentWillUnmount(); a.componentWillUnmount(); expect(active).toBe(newest);
    newest.componentWillUnmount(); expect(active).toBeNull();
  });

  test('a successful reentrant registration on the same instance survives an outer rejection', () => {
    let active; let attempt = 0; const error = new Error('outer registration');
    const controller = { setComponent(value) {
      if (value && attempt++ === 0) { value.componentDidMount(); throw error; }
      active = value;
    } };
    const component = instance('same', controller);
    expect(thrown(() => component.componentDidMount())).toEqual({ threw: true, error });
    expect(active).toBe(component);
    component.componentWillUnmount(); expect(active).toBeNull();
  });

  test('a previous owner released during a failed attempt is not cleaned twice', () => {
    let a; let disposals = 0; let active; const error = new Error('reject after release');
    const controller = { setComponent(value) {
      if (value?.props.id === 'bad') { a.componentWillUnmount(); throw error; }
      active = value;
      return () => { disposals++; if (active === value) active = null; };
    } };
    a = instance('a', controller); a.componentDidMount(); const bad = instance('bad', controller);
    expect(thrown(() => bad.componentDidMount())).toEqual({ threw: true, error });
    bad.componentWillUnmount(); a.componentWillUnmount();
    expect(active).toBeNull(); expect(disposals).toBe(1);
  });
});

describe.each([['first', x => findElement(x, () => true)], ['all', x => findElements(x, () => true)]])('%s protocol edges', (kind, search) => {
  const normalize = result => kind === 'first' ? result === undefined ? [] : [result] : result;

  test.each([undefined, null, false, 0, 1, '', 'result', 1n, Symbol('result')])('rejects primitive next result %p and closes parents', value => {
    const closed = []; let calls = 0;
    const inner = { [Symbol.iterator]() { return {
      next() { calls++; return calls === 1 ? value : { done: true }; },
      return() { closed.push('inner'); return { done: true }; },
    }; } };
    function* outer() { try { yield inner; } finally { closed.push('outer'); } }
    const result = thrown(() => search(outer()));
    expect(result.threw).toBe(true); expect(result.error).toBeInstanceOf(TypeError);
    expect(calls).toBe(1); expect(closed).toEqual(['inner', 'outer']);
  });

  test.each([null, undefined, 0, 'iterator', false, 1n, Symbol('iterator')])('rejects iterator factory result %p', value => {
    let closed = false;
    const bad = { [Symbol.iterator]() { return value; } };
    function* outer() { try { yield bad; } finally { closed = true; } }
    expect(() => search(outer())).toThrow(TypeError); expect(closed).toBe(true);
  });

  test.each([null, undefined, false, 0, 'next', {}])('rejects a non-callable next method %p and closes acquired iterators', next => {
    const closed = [];
    const bad = { [Symbol.iterator]() { return {
      next, return() { closed.push('inner'); return { done: true }; },
    }; } };
    function* outer() { try { yield bad; } finally { closed.push('outer'); } }
    expect(() => search(outer())).toThrow(TypeError);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('accepts callable iterator and step objects with the correct receivers', () => {
    const leaf = <span />; let index = 0;
    function iterator() {}
    iterator.next = function () {
      expect(this).toBe(iterator);
      function result() {}
      result.done = index++ > 0; result.value = leaf; return result;
    };
    const input = { [Symbol.iterator]() { expect(this).toBe(input); return iterator; } };
    expect(normalize(search(input))).toEqual([leaf]);
  });

  test('captured next remains in use after iterator.next is replaced', () => {
    const leaf = <span />; let index = 0; const closed = [];
    const iterator = {
      next() {
        expect(this).toBe(iterator); iterator.next = () => { throw new Error('re-read next'); };
        return index++ === 0 ? { done: false, value: leaf } : { done: true };
      },
      return() { expect(this).toBe(iterator); closed.push('close'); return { done: true }; },
    };
    expect(normalize(search({ [Symbol.iterator]: () => iterator }))).toEqual([leaf]);
    expect(closed).toEqual(kind === 'first' ? ['close'] : []);
  });

  test('factory and next calls do not depend on mutable function.call properties', () => {
    const leaf = <span />; let index = 0;
    const next = function () { expect(this).toBe(iterator); return index++ ? { done: true } : { value: leaf }; };
    next.call = () => { throw new Error('shadowed call'); };
    const iterator = { next };
    const factory = function () { expect(this).toBe(input); return iterator; };
    factory.call = () => { throw new Error('shadowed factory call'); };
    const input = { [Symbol.iterator]: factory };
    expect(normalize(search(input))).toEqual([leaf]);
  });

  test('captures overridden array iterator getters once too', () => {
    const leaf = <span />; const input = []; let reads = 0;
    Object.defineProperty(input, Symbol.iterator, { get() {
      reads++; return function* () { expect(this).toBe(input); yield leaf; };
    } });
    expect(normalize(search(input))).toEqual([leaf]); expect(reads).toBe(1);
  });

  test('a throwing next getter closes acquired iterators and preserves the original failure', () => {
    const error = new Error('next getter'); const closed = [];
    const input = { [Symbol.iterator]() { return {
      get next() { throw error; },
      return() { closed.push('inner'); throw new Error('cleanup'); },
    }; } };
    function* outer() { try { yield input; } finally { closed.push('outer'); throw new Error('outer cleanup'); } }
    expect(thrown(() => search(outer()))).toEqual({ threw: true, error });
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('malformed next results stay primary when every cleanup fails', () => {
    const closed = []; let i = 0;
    const bad = { [Symbol.iterator]() { return {
      next() { return i++ ? { done: true } : 1; },
      return() { closed.push('inner'); throw new Error('inner cleanup'); },
    }; } };
    function* outer() { try { yield bad; } finally { closed.push('outer'); throw new Error('outer cleanup'); } }
    const result = thrown(() => search(outer()));
    expect(result.error).toBeInstanceOf(TypeError); expect(closed).toEqual(['inner', 'outer']);
  });

  test('done is read before value and exhausted result values are not evaluated', () => {
    let reads = 0;
    const input = { [Symbol.iterator]() { return { next() { return {
      get done() { reads++; return true; }, get value() { throw new Error('unused value'); },
    }; } }; } };
    expect(normalize(search(input))).toEqual([]); expect(reads).toBe(1);
  });
});

describe.each([false, true])('public Wrapper callback identity (forwardRef=%p)', forwardRef => {
  test('injector get/map/setup/dispose/cleanup share the returned wrapper over replacements', () => {
    const Source = React.createContext({ value: 1 }); const contexts = []; const phases = [];
    const observe = (phase, context) => { phases.push(phase); contexts.push(context); };
    const Child = React.forwardRef((props, ref) => <input ref={ref} value={props.value} readOnly />);
    const inject = createInjector({
      dataSource: Source, sourceType: 'context', forwardRef,
      get: (source, key, context) => { observe('get', context); return source[key]; },
      map: (values, context) => { observe('map', context); return values; },
      setup: context => { observe('setup', context); return () => observe('dispose', context); },
      cleanup: context => observe('cleanup', context),
    });
    const Wrapper = inject(Child, ['value']);
    const tree = value => <Source.Provider value={value}><Wrapper /></Source.Provider>;
    const view = render(tree({ value: 1 })); view.rerender(tree({ value: 2 })); view.unmount();
    expect(new Set(phases)).toEqual(new Set(['get', 'map', 'setup', 'dispose', 'cleanup']));
    contexts.forEach(context => expect(context.Wrapper).toBe(Wrapper));
  });

  test('enhancer lookup/formatters/setup/dispose/cleanup share the returned wrapper', () => {
    const contexts = []; const phases = [];
    const observe = (phase, context) => { phases.push(phase); contexts.push(context); };
    const Child = React.forwardRef((props, ref) => <input ref={ref} readOnly />);
    const enhance = createEnhancer({
      context: {}, sourceType: 'static', forwardRef,
      lookup: (source, key, context) => { observe('lookup', context); return {}; },
      formatProps: (props, context) => { observe('props', context); void context.enhancement; return props; },
      formatChildren: (children, context) => { observe('children', context); return children; },
      formatOutput: (output, context) => { observe('output', context); return output; },
      setup: context => { observe('setup', context); return () => observe('dispose', context); },
      cleanup: context => observe('cleanup', context),
    });
    const Wrapper = enhance(Child, 'key'); const view = render(<Wrapper />); view.rerender(<Wrapper id="changed" />); view.unmount();
    expect(new Set(phases)).toEqual(new Set(['lookup', 'props', 'children', 'output', 'setup', 'dispose', 'cleanup']));
    contexts.forEach(context => expect(context.Wrapper).toBe(Wrapper));
  });
});
