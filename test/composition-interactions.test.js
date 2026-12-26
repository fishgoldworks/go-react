// Exercise component composition through rendered state and resource ownership.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  composeRefs, useComposedRefs, composeEventHandlers, createFactory,
  createInjector, createEnhancer, createDecorator, Container, ErrorBoundary,
  withPersistence, DynamicComponent, getElementPropValue,
} from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const pending = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};

// A changing component type is allowed to remount. Unrelated caller props and
// context replacement must not remount the existing host input.
describe.each([false, true])('composed ref/editor ownership, StrictMode=%s', strict => {
  test.each(['inject-enhance', 'enhance-inject'])('%s keeps edited state and changes the forwarded destination', order => {
    const Context = React.createContext(null);
    const internal = { current: null };
    const Base = React.forwardRef(function Base(props, external) {
      return <input {...props} ref={useComposedRefs(internal, external)} />;
    });
    const inject = createInjector({ dataSource: Context, forwardRef: true });
    const enhance = createEnhancer({ forwardRef: true });
    const One = order === 'inject-enhance'
      ? enhance(inject(Base, ['title']))
      : inject(enhance(Base), ['title']);
    const Field = createFactory({ default: React.memo(One) }, { forwardRef: true });
    const first = { current: null }, second = { current: null };
    const Tree = ({ target, title }) => {
      const content = <Context.Provider value={{ title }}><Field ref={target} aria-label="nested field" defaultValue="initial" /></Context.Provider>;
      return strict ? <React.StrictMode>{content}</React.StrictMode> : content;
    };
    const view = render(<Tree target={first} title="a" />);
    const node = screen.getByLabelText('nested field');
    expect(first.current).toBe(node); expect(internal.current).toBe(node);
    fireEvent.change(node, { target: { value: 'edited' } });
    view.rerender(<Tree target={second} title="b" />);
    expect(screen.getByLabelText('nested field')).toBe(node);
    expect(node.value).toBe('edited'); expect(node.title).toBe('b');
    expect(first.current).toBeNull(); expect(second.current).toBe(node);
    view.unmount(); expect(second.current).toBeNull(); expect(internal.current).toBeNull();
  });
});

test.each(['injector', 'enhancer'])('%s source replacement retains exact setup snapshots and one active subscription', kind => {
  const Context = React.createContext(null);
  const a = { id: 'a', listeners: new Set() }, b = { id: 'b', listeners: new Set() };
  const active = [], released = [];
  const options = {
    forwardRef: true,
    setup(ctx) {
      const source = kind === 'injector' ? ctx.dataSource : ctx.context;
      source.listeners.add(ctx.forceUpdate); active.push(ctx);
      return () => { source.listeners.delete(ctx.forceUpdate); released.push(ctx); };
    },
  };
  const Base = React.forwardRef((props, ref) => <input {...props} ref={ref} />);
  const Wrapper = kind === 'injector'
    ? createInjector({ ...options, dataSource: Context })(Base)
    : createEnhancer({ ...options, context: Context })(Base);
  const ref = { current: null };
  const tree = (source, label) => <React.StrictMode><Context.Provider value={source}><Wrapper ref={ref} aria-label={label} /></Context.Provider></React.StrictMode>;
  const view = render(tree(a, 'one'));
  expect(a.listeners.size).toBe(1); const node = ref.current;
  view.rerender(tree(a, 'two')); expect(a.listeners.size).toBe(1);
  view.rerender(tree(b, 'three'));
  expect(a.listeners.size).toBe(0); expect(b.listeners.size).toBe(1); expect(ref.current).toBe(node);
  act(() => { for (const listener of b.listeners) listener(); });
  expect(ref.current).toBe(node); expect(b.listeners.size).toBe(1);
  view.unmount(); expect(b.listeners.size).toBe(0); expect(ref.current).toBeNull();
  expect(released).toEqual(active);
  expect(active.every(ctx => ctx.Wrapper === Wrapper)).toBe(true);
  expect(active[0].props['aria-label']).toBe('one');
  expect(active[active.length - 1].props['aria-label']).toBe('three');
});

test.each([false, true])('a persisted injected editor survives prop-only updates; key replacement isolates data (StrictMode=%s)', strict => {
  return (async () => {
    const calls = [], loads = [], handles = [];
    const Editor = React.forwardRef((props, ref) => {
      const { initialData, onSave, title } = props;
      handles.push(onSave);
      return <input aria-label="draft" defaultValue={initialData?.value} title={title} ref={ref} />;
    });
    const Injected = createInjector({ dataSource: { title: 'injected' }, forwardRef: true })(Editor, ['title']);
    const Saved = withPersistence(Injected, {
      storageKey: props => props.id, forwardRef: true,
      load(key) { loads.push(key); return { value: key }; },
      save(key, data) { calls.push([key, data]); },
      mapLoadedProps: data => ({ initialData: data }), onSaveProp: 'onSave',
    });
    const ref = { current: null };
    const tree = (id, title) => {
      const child = <Saved id={id} title={title} ref={ref} />;
      return strict ? <React.StrictMode>{child}</React.StrictMode> : child;
    };
    const view = render(tree('a', 'caller'));
    const node = await screen.findByLabelText('draft');
    const oldSave = handles[handles.length - 1];
    fireEvent.change(node, { target: { value: 'edited' } });
    const loadCount = loads.length;
    view.rerender(tree('a', 'changed'));
    expect(screen.getByLabelText('draft')).toBe(node); expect(node.value).toBe('edited');
    expect(node.title).toBe('changed'); expect(loads).toHaveLength(loadCount);
    expect(handles[handles.length - 1]).toBe(oldSave);
    view.rerender(tree('b', 'caller'));
    await act(async () => {});
    const replacement = screen.getByLabelText('draft');
    expect(replacement).not.toBe(node); expect(replacement.value).toBe('b'); expect(ref.current).toBe(replacement);
    expect(await oldSave({ value: 'old write' })).toBe(true);
    expect(await handles[handles.length - 1]({ value: 'new write' })).toBe(true);
    expect(calls).toEqual([['a', { value: 'old write' }], ['b', { value: 'new write' }]]);
    view.unmount(); expect(ref.current).toBeNull();
  })();
});

test.each(['resolve', 'reject'])('a pending load %s after recovery cannot remount the discarded resource', async outcome => {
  const first = pending(); let received = 0;
  const loads = [], errors = [];
  const Saved = withPersistence(({ value }) => <input aria-label="resource" defaultValue={value} />, {
    storageKey: props => props.id,
    load(key) { loads.push(key); if (key === 'a') return first.promise; return { value: key }; },
    onError(error) { errors.push(error); }, placeholder: 'loading',
  });
  function Switch({ id, fail }) { if (fail) throw new Error('component failure'); return <Saved id={id} logger={null} />; }
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const tree = (id, fail) => <ErrorBoundary resetKeys={[id]} fallback="failed"><Switch id={id} fail={fail} /></ErrorBoundary>;
  const view = render(tree('a', false));
  expect(screen.getByText('loading')).not.toBeNull();
  view.rerender(tree('a', true)); expect(screen.getByText('failed')).not.toBeNull();
  view.rerender(tree('b', false));
  const node = await screen.findByLabelText('resource');
  fireEvent.change(node, { target: { value: 'edited b' } });
  await act(async () => {
    received++;
    first[outcome](outcome === 'resolve' ? { value: 'obsolete a' } : new Error('obsolete a'));
  });
  expect(received).toBe(1); expect(loads).toEqual(['a', 'b']); expect(errors).toEqual([]);
  expect(screen.getByLabelText('resource')).toBe(node); expect(node.value).toBe('edited b');
});

test('hook-using decorator receives current params without losing nested input state', () => {
  function Frame({ label, children }) {
    const [count, setCount] = React.useState(0);
    return <section aria-label={label}><button onClick={() => setCount(n => n + 1)}>{count}</button>{children}</section>;
  }
  const Decorator = createDecorator({ frame: Frame });
  const tree = label => <Decorator frame={{ label }}><input aria-label="decorated" defaultValue="initial" /></Decorator>;
  const view = render(tree('one'));
  const input = screen.getByLabelText('decorated');
  fireEvent.change(input, { target: { value: 'edited' } }); fireEvent.click(screen.getByRole('button'));
  view.rerender(tree('two'));
  expect(screen.getByLabelText('decorated')).toBe(input); expect(input.value).toBe('edited');
  expect(screen.getByRole('button').textContent).toBe('1'); expect(screen.getByLabelText('two')).not.toBeNull();
});

test.each(['throw-once', 'always-throw'])('boundary recovery closes and reacquires composed refs: %s', mode => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const object = { current: null }, boundary = React.createRef();
  let shouldThrow = true, acquired = 0, released = 0;
  const Child = () => {
    if (shouldThrow) throw new Error('unavailable');
    const ref = useComposedRefs(object, React.useCallback(() => { acquired++; return () => { released++; }; }, []));
    return <input aria-label="recovered" ref={ref} />;
  };
  const view = render(<ErrorBoundary ref={boundary} fallback="error"><Child /></ErrorBoundary>);
  expect(object.current).toBeNull();
  if (mode === 'throw-once') shouldThrow = false;
  act(() => boundary.current.reset());
  if (mode === 'throw-once') {
    expect(object.current).toBe(screen.getByLabelText('recovered')); expect(acquired - released).toBe(1);
  } else { expect(object.current).toBeNull(); expect(acquired).toBe(0); }
  view.unmount(); expect(object.current).toBeNull(); expect(acquired).toBe(released);
});

test.each([false, true])('nested event composers retain cancellation and Container lifecycle isolation: cancel=%s', cancel => {
  const trace = [];
  const click = composeEventHandlers(
    event => { trace.push('caller'); if (cancel) event.preventDefault(); },
    composeEventHandlers(() => trace.push('internal-a'), () => trace.push('internal-b')),
  );
  const view = render(<Container as="button" onClick={click} onMount={() => trace.push('mounted')} rootProps={{ onUnmount() { throw new Error('must not reach host'); } }}>go</Container>);
  fireEvent.click(screen.getByRole('button'));
  expect(trace).toEqual(cancel ? ['mounted', 'caller'] : ['mounted', 'caller', 'internal-a', 'internal-b']);
  expect(screen.getByRole('button').hasAttribute('onMount')).toBe(false); view.unmount();
});

test.each([false, true])('controller re-registration during fallback release remains owned (disposer=%s)', useDisposer => {
  let current = null, shouldReplace = false;
  const second = new DynamicComponent({ initialState: { id: 'second' } });
  const controller = {
    setComponent(instance) {
      current = instance;
      if (instance === null && shouldReplace) { shouldReplace = false; second.registerController(controller); }
      if (useDisposer && instance) return () => {
        if (current === instance) controller.setComponent(null);
      };
    },
  };
  const first = new DynamicComponent({ initialState: { id: 'first' } });
  first.registerController(controller); shouldReplace = true;
  first.releaseController(); expect(current).toBe(second);
  first.releaseController(); expect(current).toBe(second);
  second.releaseController(); expect(current).toBeNull();
});

test('successive factory variant changes detach each actual ref and never reuse the wrong host node', () => {
  const object = { current: null }, callbacks = [];
  const ref = composeRefs(object, node => { if (node) callbacks.push(node.tagName); });
  const Field = createFactory({ default: 'input', area: 'textarea' }, { forwardRef: true });
  const view = render(<Field ref={ref} aria-label="variant" />);
  const input = object.current;
  view.rerender(<Field ref={ref} variant="area" aria-label="variant" />);
  expect(object.current.tagName).toBe('TEXTAREA'); expect(object.current).not.toBe(input);
  expect(callbacks).toEqual(['INPUT', 'TEXTAREA']); view.unmount(); expect(object.current).toBeNull();
});

test('React element ref reads remain warning-free for a memo-forwarding factory result', () => {
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  const ref = React.createRef();
  const Field = createFactory({ default: React.memo(React.forwardRef((props, target) => <input {...props} ref={target} />)) }, { forwardRef: true });
  const element = <Field ref={ref} key="raw" />;
  expect(getElementPropValue(element, 'ref')).toBe(ref); expect(getElementPropValue(element, 'key')).toBe('raw');
  const view = render(element); expect(ref.current.tagName).toBe('INPUT'); view.unmount();
  expect(errors).not.toHaveBeenCalled();
});
