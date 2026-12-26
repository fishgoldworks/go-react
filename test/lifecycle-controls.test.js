import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { composeRefs, useComposedRefs, createInjector, createEnhancer, DynamicComponent, ErrorBoundary, withPersistence, findElement, findElements } from 'go-react';
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test.each(['injector', 'enhancer'])('%s returns the reported Wrapper without forwarding', kind => {
  let context; const config = { setup: value => { context = value; } };
  const Wrapper = kind === 'injector' ? createInjector(config)(() => null) : createEnhancer(config)(() => null);
  render(<Wrapper />); expect(context.Wrapper).toBe(Wrapper);
});
test.each(['injector', 'enhancer'])('%s ordinary public forwarded ref reaches the input and clears on unmount', kind => {
  const ref = React.createRef();
  const Child = React.forwardRef((props, forwarded) => <input ref={forwarded} aria-label="forwarded" />);
  const Wrapper = kind === 'injector' ? createInjector({ forwardRef: true })(Child) : createEnhancer({ forwardRef: true })(Child);
  const view = render(<Wrapper ref={ref} />);
  expect(ref.current).toBe(screen.getByLabelText('forwarded'));
  view.unmount(); expect(ref.current).toBeNull();
});
test('a sole accepted legacy controller registration clears on unmount', () => {
  let active;
  const controller = { setComponent(value) { active = value; } };
  const view = render(<DynamicComponent controller={controller} render={() => null} />);
  expect(active).toBeInstanceOf(DynamicComponent); view.unmount(); expect(active).toBeNull();
});
test('latest successful legacy owner unmount clears without restoring previous owner', () => {
  let active;
  const controller = { setComponent(value) { active = value; } };
  const first = render(<DynamicComponent id="first" controller={controller} render={() => null} />);
  const second = render(<DynamicComponent id="second" controller={controller} render={() => null} />);
  expect(active.props.id).toBe('second'); second.unmount(); expect(active).toBeNull();
  first.unmount(); expect(active).toBeNull();
});
test('an ownership-aware controller disposer still clears an accepted owner after rejected registration', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let active = null;
  const controller = { setComponent(value) {
    if (value?.props.id === 'bad') throw new Error('reject');
    active = value; return () => { if (active === value) active = null; };
  } };
  const first = render(<DynamicComponent id="good" controller={controller} render={() => null} />);
  const second = render(<ErrorBoundary fallback="rejected"><DynamicComponent id="bad" controller={controller} render={() => null} /></ErrorBoundary>);
  expect(active.props.id).toBe('good'); first.unmount(); expect(active).toBeNull(); second.unmount();
});
test('generator searches retain original nodes and close on first match', () => {
  const element = <span />; const cleanupCalls = [];
  function* stream() { try { yield element; yield <i />; } finally { cleanupCalls.push('closed'); } }
  expect(findElement(stream(), () => true)).toBe(element); expect(cleanupCalls).toEqual(['closed']);
  expect(findElements(new Set([element]), () => true)).toEqual([element]);
});
test('composed refs track changing imperative handles and clean the last handle', () => {
  const object = React.createRef(); const released = [];
  const callback = value => () => released.push(value.id);
  const View = React.forwardRef(({ id }, forwarded) => {
    const ref = useComposedRefs(forwarded, callback);
    React.useImperativeHandle(ref, () => ({ id }), [id, ref]);
    return null;
  });
  const view = render(<View ref={object} id="a" />); expect(object.current.id).toBe('a');
  view.rerender(<View ref={object} id="b" />); expect(object.current.id).toBe('b'); expect(released).toEqual(['a']);
  view.unmount(); expect(object.current).toBeNull(); expect(released).toEqual(['a', 'b']);
});
test('a stale composed-ref cleanup cannot clear a newer attachment', () => {
  const object = { current: null }; const ref = composeRefs(object); const a = {}; const b = {};
  const releaseA = ref(a); ref(b); if (releaseA) releaseA();
  expect(object.current).toBe(b); ref(null); expect(object.current).toBeNull();
});
test('abandoned resource-key transition neither loads its resource nor overwrites the committed editor', async () => {
  let choose; let unblock; let pending = true;
  const loadKeys = [];
  const suspended = new Promise(resolve => { unblock = resolve; });
  const Editor = ({ value }) => <input aria-label="editor" defaultValue={value} />;
  const Saved = withPersistence(Editor, {
    storageKey: props => props.documentId,
    load: async key => { loadKeys.push(key); return { value: key }; },
    placeholder: <span>loading</span>
  });
  function Gate({ id }) { if (id === 'b' && pending) throw suspended; return null; }
  function App() {
    const [id, setId] = React.useState('a'); choose = setId;
    return <React.Suspense fallback="suspended"><Saved documentId={id} /><Gate id={id} /></React.Suspense>;
  }
  render(<App />); const a = await screen.findByLabelText('editor');
  fireEvent.change(a, { target: { value: 'edited a' } });
  await act(async () => { React.startTransition(() => choose('b')); });
  expect(loadKeys).toEqual(['a']); expect(screen.getByLabelText('editor')).toBe(a); expect(a.value).toBe('edited a');
  await act(async () => { choose('c'); });
  expect(loadKeys).toEqual(['a', 'c']); expect(screen.getByLabelText('editor').value).toBe('c');
  await act(async () => { pending = false; unblock(); });
  expect(loadKeys).toEqual(['a', 'c']); expect(screen.getByLabelText('editor').value).toBe('c');
});
