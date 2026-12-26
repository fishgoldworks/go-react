import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createEnhancer, createFactory, createInjector, createProvide, withPersistence } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });

const Input = React.forwardRef((props, ref) => <input ref={ref} aria-label={props.label} />);
const wrappers = [
  ['provide', true, (options, map) => createProvide(options)(Input, [], (_, ctx) => map(ctx.props))],
  ['inject', false, (options, map) => createInjector(options)(Input, { map: (_, ctx) => map(ctx.props) })],
  ['factory', false, (options, map) => createFactory({ default: Input }, { ...options, mapProps: map })],
  ['enhancer', false, (options, map) => createEnhancer({ ...options, formatProps: map })(Input)],
  ['persistence', false, (options, map) => withPersistence(Input, {
    ...options, storageKey: 'draft', load: () => ({}), mapLoadedProps: (_, props) => map(props)
  })]
];

function allowReact18RefWarning() {
  // React 18 can warn before a wrapper with forwarding disabled is called.
  const original = console.error;
  jest.spyOn(console, 'error').mockImplementation((message, ...args) => {
    if (!String(message).includes('Function components cannot be given refs')) original(message, ...args);
  });
}

describe.each(wrappers)('%s caller refs', (_name, defaultForward, make) => {
  test.each([undefined, false, true])('forwardRef=%p separates refs from ordinary props', async flag => {
    const forwards = flag ?? defaultForward;
    if (!forwards) allowReact18RefWarning();
    const caller = React.createRef(), mapped = React.createRef(), inputs = [];
    const Wrapped = make(flag === undefined ? {} : { forwardRef: flag }, props => {
      inputs.push(props);
      return { label: props.label, ref: mapped };
    });
    const view = render(<Wrapped ref={caller} label="editor" />);
    const node = await screen.findByLabelText('editor');
    expect(inputs.length).toBeGreaterThan(0);
    for (const props of inputs) expect(Object.prototype.hasOwnProperty.call(props, 'ref')).toBe(false);
    expect(caller.current).toBe(forwards ? node : null);
    expect(mapped.current).toBe(forwards ? null : node);
    view.unmount();
    expect(caller.current).toBeNull();
    expect(mapped.current).toBeNull();
  });

  test('nullish caller refs preserve the mapped ref across attachment and replacement', async () => {
    const mapped = React.createRef(), other = React.createRef(), calls = [];
    const Wrapped = make({ forwardRef: true }, () => ({ ref: mapped }));
    const callback = node => {
      calls.push(node);
      if (node && React.version.startsWith('19.')) return () => calls.push('cleanup');
    };
    const view = render(<Wrapped />);
    const node = await screen.findByRole('textbox');
    expect(mapped.current).toBe(node);
    view.rerender(<Wrapped ref={callback} />);
    expect(mapped.current).toBeNull();
    expect(calls).toEqual([node]);
    view.rerender(<Wrapped ref={other} />);
    expect(calls).toEqual([node, React.version.startsWith('19.') ? 'cleanup' : null]);
    expect(other.current).toBe(node);
    view.rerender(<Wrapped ref={null} />);
    expect(other.current).toBeNull();
    expect(mapped.current).toBe(node);
    view.unmount();
    expect(mapped.current).toBeNull();
  });
});

test.each([['provide', createProvide], ['inject', createInjector]])('%s wrapper opt-out blocks ref propagation', async (_name, create) => {
  allowReact18RefWarning();
  const caller = React.createRef();
  let context;
  const Wrapped = create({ forwardRef: true })(Input, {
    forwardRef: false, map: (_, ctx) => { context = ctx; return ctx.props; }
  });
  render(<Wrapped ref={caller} label="editor" />);
  expect(await screen.findByLabelText('editor')).toBeTruthy();
  expect(caller.current).toBeNull();
  expect(context.ref).toBeUndefined();
  expect(Object.prototype.hasOwnProperty.call(context.props, 'ref')).toBe(false);
});

test('a persistence resolver never sees the caller ref when forwarding is disabled', async () => {
  allowReact18RefWarning();
  let received;
  const caller = React.createRef();
  const View = withPersistence(Input, {
    storageKey: props => { received = props; return props.id; },
    load: () => ({ label: 'ready' })
  });
  render(<View id="draft" ref={caller} />);
  await screen.findByLabelText('ready');
  expect(Object.prototype.hasOwnProperty.call(received, 'ref')).toBe(false);
  expect(caller.current).toBeNull();
});

test('wrappers reject non-boolean ref settings before rendering', () => {
  expect(() => createEnhancer({ forwardRef: 'false' })).toThrow(/forwardRef/);
  expect(() => withPersistence(Input, { storageKey: 'draft', forwardRef: 1 })).toThrow(/forwardRef/);
});

test.each([false, true])('function enhancements preserve a configured ref with forwardRef=%p', forwardRef => {
  const configured = React.createRef();
  const wrap = createEnhancer({ forwardRef, formatProps: () => ({ ref: configured }) });
  const View = wrap(Input, (Component, props) => <Component {...props} />);
  const view = render(<View />);
  expect(configured.current).toBe(screen.getByRole('textbox'));
  view.unmount();
  expect(configured.current).toBeNull();
});
