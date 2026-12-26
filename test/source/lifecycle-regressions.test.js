import React, { createContext, StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Container, DynamicComponent, FilteredChildren, createDecorator, createEnhancer,
  createInjector, findElementByProp, findElementsByProps, findElementsByType, withPersistence } from '../../src/index';
import { defaultFormatChildren } from '../../src/createEnhancer';

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

describe('decorator compatibility', () => {
  test('legacy callbacks retain the original second argument', () => {
    const Decorator = createDecorator({ frame: ({ children }, context) =>
      <section title={context.props.label}>{children}</section> }, { mode: 'legacy' });
    render(<Decorator frame label="original">content</Decorator>);
    expect(screen.getByText('content')).toHaveAttribute('title', 'original');
  });
  test('component mode supports memo and class components', () => {
    class Frame extends React.Component { render() { return <section>{this.props.children}</section>; } }
    const Label = React.memo(({ children }) => <span title="memo">{children}</span>);
    const Decorator = createDecorator({ frame: Frame, label: Label });
    render(<Decorator frame label>content</Decorator>);
    expect(screen.getByTitle('memo')).toContainElement(screen.getByText('content'));
  });
  test('inherited mapping names do not activate decorators', () => {
    const mappings = Object.create({ inherited: () => <span>wrong</span> });
    const Decorator = createDecorator(mappings);
    render(<Decorator inherited>correct</Decorator>);
    expect(screen.queryByText('wrong')).toBeNull();
    expect(screen.getByText('correct')).toBeInTheDocument();
  });
});

describe('enhancement identity and rendering', () => {
  test('cloning preserves unkeyed/keyed identities and nested arrays', () => {
    const unkeyed = <input />;
    const keyed = <input key="manual" />;
    const result = defaultFormatChildren([unkeyed, [keyed]], { options: { forcedChildProps: { title: 'enhanced' } } });
    expect(result[0].key).toBeNull();
    expect(result[1][0].key).toBe('manual');
    expect(result[1][0].props.title).toBe('enhanced');
  });
  test('does not inject DOM props into fragments', () => {
    const fragment = <><span /></>;
    expect(defaultFormatChildren(fragment, { options: { forcedChildProps: { title: 'invalid' } } })).toBe(fragment);
  });
  test('direct function render callbacks are applied with formatted props', () => {
    const Enhanced = createEnhancer({})(({ title, children }) => <span title={title}>{children}</span>,
      (Component, props) => <Component {...props} title={`rendered:${props.title}`} />,
      { forcedProps: { title: 'forced' } });
    render(<Enhanced title="user">content</Enhanced>);
    expect(screen.getByText('content')).toHaveAttribute('title', 'rendered:forced');
  });
  test('function render callbacks retain forwarded refs', () => {
    const ref = React.createRef();
    const Base = React.forwardRef((props, ref) => <input {...props} ref={ref} />);
    const Enhanced = createEnhancer({ forwardRef: true })(Base, (Component, props) => <Component {...props} title="ready" />);
    render(<Enhanced ref={ref} />);
    expect(ref.current).toBe(screen.getByRole('textbox'));
    expect(ref.current).toHaveAttribute('title', 'ready');
  });
  test('custom formatOutput still decides whether to apply a function enhancement', () => {
    const renderFn = jest.fn(() => null);
    const Enhanced = createEnhancer({ context: { x: renderFn }, formatOutput: rendered => rendered })(
      () => <span>unchanged</span>, 'x');
    render(<Enhanced />);
    expect(screen.getByText('unchanged')).toBeInTheDocument();
    expect(renderFn).not.toHaveBeenCalled();
  });
});

describe('context source and subscription ownership', () => {
  test.each([0, false, '', null, undefined])('string injection preserves the static source %p', dataSource => {
    let received;
    const Injected = createInjector({ dataSource })(props => { received = props.data; return null; }, 'data');
    render(<Injected />);
    expect(received).toBe(dataSource);
  });
  test('explicit static mode can inject a context object without consuming it', () => {
    const context = createContext(42);
    let received;
    const Injected = createInjector({ dataSource: context, sourceType: 'static' })(props => { received = props.data; return null; }, 'data');
    render(<Injected />);
    expect(received).toBe(context);
  });
  test('an enhancer accepts a static object containing a Provider property', () => {
    const Enhanced = createEnhancer({ context: { Provider: 'plain field', x: { forcedProps: { title: 'right' } } } })(
      props => <span {...props}>content</span>, 'x');
    render(<Enhanced />);
    expect(screen.getByText('content')).toHaveAttribute('title', 'right');
  });
  test('null mapping result is harmless with a per-key override policy', () => {
    const Injected = createInjector({ dataSource: {}, map: () => null, overrideUserProps: { title: true } })(
      props => <span {...props}>content</span>, []);
    render(<Injected title="user" />);
    expect(screen.getByText('content')).toHaveAttribute('title', 'user');
  });
  test.each(['injector', 'enhancer'])('%s disposes replacement sources, keeps forceUpdate stable, and does not resubscribe for props', kind => {
    const Source = createContext(null);
    const trace = [], updates = [];
    const setup = context => {
      const source = kind === 'injector' ? context.dataSource : context.context;
      trace.push(`start:${source.name}`);
      updates.push(context.forceUpdate);
      return () => trace.push(`stop:${source.name}`);
    };
    const Wrapped = kind === 'injector'
      ? createInjector({ dataSource: Source, setup })(() => null, [])
      : createEnhancer({ context: Source, setup })(() => null);
    const first = { name: 'first' }, second = { name: 'second' };
    const { rerender, unmount } = render(<Source.Provider value={first}><Wrapped count={1} /></Source.Provider>);
    rerender(<Source.Provider value={first}><Wrapped count={2} /></Source.Provider>);
    rerender(<Source.Provider value={second}><Wrapped count={3} /></Source.Provider>);
    unmount();
    expect(trace).toEqual(['start:first', 'stop:first', 'start:second', 'stop:second']);
    expect(updates[0]).toBe(updates[1]);
  });
  test.each(['injector', 'enhancer'])('%s leaves no subscriptions after Strict Mode unmount', kind => {
    const listeners = new Set();
    const setup = ({ forceUpdate }) => { listeners.add(forceUpdate); return () => listeners.delete(forceUpdate); };
    const Wrapped = kind === 'injector' ? createInjector({ setup })(() => null, []) : createEnhancer({ setup })(() => null);
    const { unmount } = render(<StrictMode><Wrapped /></StrictMode>);
    expect(listeners.size).toBe(1);
    unmount();
    expect(listeners.size).toBe(0);
  });
});

describe('persistence failures, retries and save reporting', () => {
  test('load rejection renders an error fallback, reports once, and retries', async () => {
    const failure = new Error('offline');
    const logger = { warn: jest.fn(), error: jest.fn() };
    const onError = jest.fn();
    const load = jest.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce({ value: 'restored' });
    const Persisted = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: 'draft', load, onError, placeholder: <span>loading</span>,
      errorFallback: ({ error, retry }) => <button onClick={retry}>{error.message}</button>
    });
    render(<Persisted logger={logger} />);
    fireEvent.click(await screen.findByRole('button', { name: 'offline' }));
    expect(await screen.findByText('restored')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledWith(failure, { operation: 'load', storageKey: 'draft' });
    expect(onError).toHaveBeenCalledTimes(1);
  });
  test('synchronous load throws are handled like rejections', async () => {
    const Persisted = withPersistence(() => <span>wrong</span>, {
      storageKey: 'draft', load() { throw new Error('sync failure'); }, errorFallback: <span>failed</span>
    });
    render(<Persisted logger={{ error: jest.fn() }} />);
    expect(await screen.findByText('failed')).toBeInTheDocument();
  });
  test('unmounted load rejections do not notify an obsolete component', async () => {
    const pending = deferred();
    const onError = jest.fn();
    const Persisted = withPersistence(() => null, { storageKey: 'draft', load: () => pending.promise, onError });
    const { unmount } = render(<Persisted />);
    unmount();
    await act(async () => pending.reject(new Error('obsolete')));
    expect(onError).not.toHaveBeenCalled();
  });
  test('missing load uses the error fallback rather than a permanent loading state', async () => {
    const Persisted = withPersistence(() => <span>wrong</span>, { storageKey: 'draft', errorFallback: <span>missing loader</span>, placeholder: <span>loading</span> });
    render(<Persisted logger={{ warn: jest.fn(), error: jest.fn() }} />);
    expect(await screen.findByText('missing loader')).toBeInTheDocument();
    expect(screen.queryByText('loading')).toBeNull();
  });
  test('save rejection resolves false and notifies onError using the current logger', async () => {
    let saveCallback;
    const error = new Error('write failed');
    const onError = jest.fn();
    const firstLogger = { error: jest.fn() }, secondLogger = { error: jest.fn() };
    const load = jest.fn().mockResolvedValue({});
    const Persisted = withPersistence(({ onSave }) => { saveCallback = onSave; return <span>ready</span>; }, {
      storageKey: 'draft', load, save: () => Promise.reject(error), onError
    });
    const { rerender } = render(<Persisted logger={firstLogger} />);
    await screen.findByText('ready');
    const originalCallback = saveCallback;
    rerender(<Persisted logger={secondLogger} />);
    expect(saveCallback).toBe(originalCallback);
    expect(await saveCallback({ value: 'edit' })).toBe(false);
    expect(load).toHaveBeenCalledTimes(1);
    expect(firstLogger.error).not.toHaveBeenCalled();
    expect(secondLogger.error).toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(error, { operation: 'save', storageKey: 'draft' });
  });
});

describe('controller disposal ownership', () => {
  const makeController = () => ({ current: null, setComponent(component) { this.current = component; } });
  test('an older unmount cannot clear a newer registration', () => {
    const controller = makeController();
    const first = render(<DynamicComponent controller={controller} />);
    const second = render(<DynamicComponent controller={controller} />);
    const current = controller.current;
    first.unmount();
    expect(controller.current).toBe(current);
    second.unmount();
    expect(controller.current).toBeNull();
  });
  test('unrelated updates do not register again', () => {
    const controller = { setComponent: jest.fn() };
    const { rerender } = render(<DynamicComponent controller={controller} />);
    rerender(<DynamicComponent controller={controller} title="changed" />);
    expect(controller.setComponent).toHaveBeenCalledTimes(1);
  });
  test('a returned disposer is called exactly once on replacement or unmount', () => {
    const releaseFirst = jest.fn(), releaseSecond = jest.fn();
    const first = { setComponent: jest.fn(() => releaseFirst) };
    const second = { setComponent: jest.fn(() => releaseSecond) };
    const { rerender, unmount } = render(<DynamicComponent controller={first} />);
    rerender(<DynamicComponent controller={second} />);
    expect(releaseFirst).toHaveBeenCalledTimes(1);
    unmount();
    expect(releaseSecond).toHaveBeenCalledTimes(1);
    expect(first.setComponent).toHaveBeenCalledTimes(1);
    expect(second.setComponent).toHaveBeenCalledTimes(1);
  });
});

describe('child traversal and host props', () => {
  test('props predicates never inspect non-element children', () => {
    const predicate = props => props.title === 'keep';
    render(<FilteredChildren filterByProps={predicate}>{null}{false}{0}{'text'}<span title="keep">kept</span></FilteredChildren>);
    expect(screen.getByText('kept')).toBeInTheDocument();
    expect(screen.queryByText('text')).toBeNull();
  });
  test('scalar text is one child, not a string of indexed characters', () => {
    expect(new Container({ children: 'hello' }).getChildAt(0)).toBe('hello');
  });
  test('raw keys survive nested arrays, iterables and fragment traversal', () => {
    const target = <span key="a:b=c" title="target" />;
    const children = <>{new Set([[target]])}</>;
    expect(findElementByProp(children, 'key', 'a:b=c', { deep: true })).toBe(target);
    expect(findElementsByProps(children, { key: 'a:b=c' }, { deep: true })).toEqual([target]);
    expect(findElementsByType(children, 'span', { deep: true })).toEqual([target]);
  });
  test('array nesting is transparent without searching element descendants', () => {
    const target = <span key="target" />;
    const nested = <span key="nested" />;
    expect(findElementsByType([[target], <div key="parent">{nested}</div>], 'span')).toEqual([target]);
  });
  test('custom roots still receive custom and lifecycle props', () => {
    let received;
    const Root = props => { received = props; return <span>root</span>; };
    const onMount = jest.fn();
    render(<Container as={Root} onMount={onMount} custom="preserved" />);
    expect(received.onMount).toBe(onMount);
    expect(received.custom).toBe('preserved');
  });
});

// Ensure the new internal adapters preserve explicit mode/iterator ownership.
test('explicit static sources are not inspected for a context brand', () => {
  const dataSource = { get $$typeof() { throw new Error('do not inspect static data'); } };
  let observed;
  const Injected = createInjector({ dataSource, sourceType: 'static' })(props => { observed = props.value; return null; }, 'value');
  render(<Injected />);
  expect(observed).toBe(dataSource);
});

test('an early search closes a supplied generator', () => {
  const target = <span id="target" />;
  let closed = false;
  function* nodes() { try { yield target; yield <span />; } finally { closed = true; } }
  expect(findElementByProp(nodes(), 'id', 'target')).toBe(target);
  expect(closed).toBe(true);
});

// Error observers and loggers may also return promises; none are left unobserved.
test('rejecting loggers and error observers do not escape the handled load failure', async () => {
  const logger = {
    warn: jest.fn(async () => { throw new Error('warn sink failed'); }),
    error: jest.fn(async () => { throw new Error('error sink failed'); })
  };
  const Persisted = withPersistence(() => null, {
    storageKey: 'draft', errorFallback: <span>handled failure</span>,
    onError: async () => { throw new Error('observer failed'); }
  });
  render(<Persisted logger={logger} />);
  expect(await screen.findByText('handled failure')).toBeInTheDocument();
  await act(async () => { await Promise.resolve(); });
  expect(logger.warn).toHaveBeenCalledTimes(1);
  expect(logger.error).toHaveBeenCalled();
});
