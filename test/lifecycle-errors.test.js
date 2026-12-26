// Observable lifecycle, recovery and async ownership contracts, not implementation mocks.
import React, { StrictMode, useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { EventComponent, COMPONENT_EVENT_TYPES, ERROR_BOUNDARY_EVENT_TYPES,
  ErrorBoundary, DynamicComponent, withPersistence, createEnhancer, createInjector } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
const muteReactError = () => jest.spyOn(console, 'error').mockImplementation(() => {});

describe('persistence terminal states and save contracts', () => {
  test.each([null, undefined])('an empty load result %p preserves caller props and completes loading', async result => {
    const Persisted = withPersistence(({ title }) => <span>{title}</span>, { storageKey: 'draft', load: () => result });
    render(<Persisted title="caller" />);
    expect(await screen.findByText('caller')).toBeInTheDocument();
  });
  test('load and caller callbacks cannot replace the injected persistence callback', async () => {
    let callback;
    const attempts = [];
    const caller = () => { throw new Error('caller callback'); };
    const stored = () => { throw new Error('stored callback'); };
    const Persisted = withPersistence(({ onSave }) => { callback = onSave; return <span>ready</span>; }, {
      storageKey: 'draft', load: () => ({ onSave: stored }), save: (key, data) => { attempts.push([key, data]); }
    });
    const { rerender } = render(<Persisted onSave={caller} />);
    await screen.findByText('ready');
    const first = callback;
    rerender(<Persisted onSave={caller} title="changed" />);
    expect(callback).toBe(first);
    expect(await callback({ answer: 42 })).toBe(true);
    expect(attempts).toEqual([['draft', { answer: 42 }]]);
  });
  test.each([null, undefined])('save skips missing data %p and resolves false', async data => {
    let callback;
    const saved = [];
    const warnings = [];
    const Persisted = withPersistence(({ onSave }) => { callback = onSave; return <span>ready</span>; }, {
      storageKey: 'draft', load: () => ({}), save: value => saved.push(value)
    });
    render(<Persisted logger={{ warn: message => warnings.push(message) }} />);
    await screen.findByText('ready');
    expect(await callback(data)).toBe(false);
    expect(saved).toEqual([]);
    expect(warnings[0]).toContain('No data to save');
  });
  test.each([false, 0, ''])('save accepts a valid falsy payload %p', async data => {
    let callback;
    const saved = [];
    const Persisted = withPersistence(({ onSave }) => { callback = onSave; return <span>ready</span>; }, {
      storageKey: 'key', load: () => ({}), save: (key, data) => saved.push([key, data])
    });
    render(<Persisted />);
    await screen.findByText('ready');
    expect(await callback(data)).toBe(true);
    expect(saved).toEqual([['key', data]]);
  });
  test.each(['throw', 'reject', 'absent'])('a missing save handler tolerates logger.warn that is %s', mode => {
    // All promise failures are observed; the component must remain usable.
    return (async () => {
      let callback;
      const logger = mode === 'absent' ? {} : { warn() {
        if (mode === 'throw') throw new Error('logger');
        return Promise.reject(new Error('logger'));
      } };
      const Persisted = withPersistence(({ onSave }) => { callback = onSave; return <span>ready</span>; }, { storageKey: 'draft', load: () => ({}) });
      render(<Persisted logger={logger} />);
      await screen.findByText('ready');
      expect(await callback({ value: 1 })).toBe(false);
      await act(async () => {});
      expect(screen.getByText('ready')).toBeInTheDocument();
    })();
  });
  test.each(['throw', 'reject'])('a %s from onError does not defeat the error fallback', async mode => {
    const storageError = new Error('storage failure');
    const observerError = new Error('observer failure');
    const logged = [];
    const Persisted = withPersistence(() => null, {
      storageKey: 'draft', load: () => Promise.reject(storageError), errorFallback: <span>recoverable</span>,
      onError() { if (mode === 'throw') throw observerError; return Promise.reject(observerError); }
    });
    render(<Persisted logger={{ error: (_message, error) => logged.push(error) }} />);
    await screen.findByText('recoverable');
    await waitFor(() => expect(logged).toEqual([storageError, observerError]));
  });
  test.each([null, {}, { warn() {} }, { error() { throw new Error('broken'); } }, { error: async () => { throw new Error('broken'); } }])('a load error remains handled with logger %p', async logger => {
    const Persisted = withPersistence(() => null, { storageKey: 'draft', load: () => { throw new Error('load'); }, errorFallback: <span>error state</span> });
    render(<Persisted logger={logger} />);
    expect(await screen.findByText('error state')).toBeInTheDocument();
  });
  test('missing load ends the placeholder and exposes a typed error to the fallback', async () => {
    let observed;
    const Persisted = withPersistence(() => null, {
      storageKey: 'missing', placeholder: <span>loading</span>,
      errorFallback: context => { observed = context; return <span>error</span>; }
    });
    render(<Persisted logger={null} />);
    await screen.findByText('error');
    expect(observed.error).toBeInstanceOf(TypeError);
    expect(observed.storageKey).toBe('missing');
    expect(typeof observed.retry).toBe('function');
    expect(screen.queryByText('loading')).toBeNull();
  });
  test('a save rejection reports metadata and resolves false without hiding the editor', async () => {
    const failure = new Error('write failure');
    let callback;
    const errors = [];
    const Persisted = withPersistence(({ onSave }) => { callback = onSave; return <span>editor</span>; }, {
      storageKey: 'draft', load: () => ({}), save: () => Promise.reject(failure),
      onError: (error, details) => errors.push([error, details])
    });
    render(<Persisted logger={null} />);
    await screen.findByText('editor');
    expect(await callback({ value: 1 })).toBe(false);
    expect(errors).toEqual([[failure, { operation: 'save', storageKey: 'draft' }]]);
    expect(screen.getByText('editor')).toBeInTheDocument();
  });
  test('a stale StrictMode rejection cannot hide successfully loaded data or report an error', async () => {
    const first = deferred(), second = deferred();
    let calls = 0;
    const errors = [];
    const Persisted = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: 'draft', load: () => (++calls === 1 ? first.promise : second.promise), onError: error => errors.push(error)
    });
    render(<StrictMode><Persisted logger={null} /></StrictMode>);
    await act(async () => second.resolve({ value: 'fresh' }));
    await act(async () => first.reject(new Error('obsolete')));
    expect(screen.getByText('fresh')).toBeInTheDocument();
    expect(errors).toEqual([]);
  });
  test('unmounting before a load resolves never mounts the wrapped component', async () => {
    const pending = deferred();
    const trace = [];
    function Editor() { useEffect(() => { trace.push('mounted'); }, []); return null; }
    const Persisted = withPersistence(Editor, { storageKey: 'draft', load: () => pending.promise });
    const { unmount } = render(<Persisted />);
    unmount();
    await act(async () => pending.resolve({}));
    expect(trace).toEqual([]);
  });
});

describe('event and controller ownership', () => {
  test('event constants are frozen and contain the documented lifecycle names', () => {
    expect(COMPONENT_EVENT_TYPES).toEqual({ MOUNT: 'mount', UPDATE: 'update', UNMOUNT: 'unmount' });
    expect(ERROR_BOUNDARY_EVENT_TYPES).toEqual({ ...COMPONENT_EVENT_TYPES, CATCH: 'catch' });
    expect(Object.isFrozen(COMPONENT_EVENT_TYPES)).toBe(true);
    expect(Object.isFrozen(ERROR_BOUNDARY_EVENT_TYPES)).toBe(true);
  });
  test('listeners run in registration order, once unregisters, and callback sees cancellation', () => {
    const component = new EventComponent({ eventContext: { id: 1 } });
    const trace = [];
    const on = event => { trace.push('on'); event.preventDefault(); };
    expect(component.on('change', on).once('change', () => trace.push('once'))).toBe(component);
    const event = component.notifyEvent('change', { cancelable: true, detail: 42 }, (event, context) => {
      trace.push(`callback:${event.defaultPrevented}:${context.id}`);
    });
    expect(event.detail).toBe(42);
    component.off('change', on).notifyEvent('change');
    expect(trace).toEqual(['on', 'once', 'callback:true:1']);
  });
  test('listener exceptions propagate and stop the optional callback', () => {
    const component = new EventComponent({});
    const trace = [];
    component.on('change', () => { throw new Error('listener'); });
    expect(() => component.notifyEvent('change', {}, () => trace.push('callback'))).toThrow('listener');
    expect(trace).toEqual([]);
  });
  test('the EventEmitter-reserved error event requires a listener', () => {
    const component = new EventComponent({});
    expect(() => component.notifyEvent('error')).toThrow();
    let observed;
    component.on('error', event => { observed = event; });
    component.notifyEvent('error');
    expect(observed.type).toBe('error');
  });
  test('a controller may be added and later removed without resetting component state', () => {
    let current;
    const controller = { setComponent: component => { current = component; } };
    const draw = (state) => <span>{state.value}</span>;
    const { rerender } = render(<DynamicComponent initialState={{ value: 'initial' }} render={draw} />);
    rerender(<DynamicComponent controller={controller} initialState={{ value: 'ignored' }} render={draw} />);
    act(() => current.setState({ value: 'updated' }));
    rerender(<DynamicComponent render={draw} />);
    expect(current).toBeNull();
    expect(screen.getByText('updated')).toBeInTheDocument();
  });
  test('an invalid controller is caught by the surrounding ErrorBoundary', () => {
    muteReactError();
    let caught;
    render(<ErrorBoundary fallback={<span>failed</span>} onCatch={event => { caught = event.detail.error; }}>
      <DynamicComponent controller={{}} />
    </ErrorBoundary>);
    expect(screen.getByText('failed')).toBeInTheDocument();
    expect(caught).toBeInstanceOf(TypeError);
  });
  test('a throwing registration is caught without retaining a live controller owner', () => {
    muteReactError();
    const error = new Error('register');
    let caught;
    const controller = { setComponent() { throw error; } };
    render(<ErrorBoundary fallback={<span>failed</span>} onCatch={event => { caught = event.detail.error; }}>
      <DynamicComponent controller={controller} />
    </ErrorBoundary>);
    expect(caught).toBe(error);
    expect(screen.getByText('failed')).toBeInTheDocument();
  });
  test('controller disposal failures still notify unmount and reach an error boundary', () => {
    muteReactError();
    const trace = [];
    const controller = { setComponent: () => () => { trace.push('dispose'); throw new Error('dispose'); } };
    const tree = show => <ErrorBoundary fallback={<span>failed</span>} onCatch={() => trace.push('caught')}>
      {show && <DynamicComponent controller={controller} onUnmount={() => trace.push('unmount')} />}
    </ErrorBoundary>;
    const { rerender } = render(tree(true));
    rerender(tree(false));
    expect(trace).toEqual(['dispose', 'unmount', 'caught']);
  });
});

describe('error boundary rendering and reset', () => {
  test.each([undefined, null, false, 'static fallback'])('a static fallback %p handles descendant render failures', fallback => {
    muteReactError();
    function Broken() { throw new Error('render'); }
    const { container } = render(<ErrorBoundary fallback={fallback}><Broken /></ErrorBoundary>);
    expect(container.textContent).toBe(typeof fallback === 'string' ? fallback : '');
  });
  test('functional fallback can retry after the underlying error is corrected', () => {
    muteReactError();
    let broken = true;
    function Child() { if (broken) throw new Error('temporary'); return <span>recovered</span>; }
    render(<ErrorBoundary fallback={({ error, reset }) => <button onClick={reset}>{error.message}</button>}><Child /></ErrorBoundary>);
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'temporary' }));
    expect(screen.getByText('recovered')).toBeInTheDocument();
  });
  test.each(['injector', 'enhancer'])('%s cleanup callback still runs if a returned disposer throws', kind => {
    muteReactError();
    const trace = [];
    const config = {
      setup: () => () => { trace.push('dispose'); throw new Error('dispose'); },
      cleanup: () => trace.push('cleanup')
    };
    const Wrapper = kind === 'injector' ? createInjector(config)(() => null, []) : createEnhancer(config)(() => null);
    const tree = show => <ErrorBoundary fallback={<span>failed</span>} onCatch={() => trace.push('caught')}>{show && <Wrapper />}</ErrorBoundary>;
    const { rerender } = render(tree(true));
    rerender(tree(false));
    expect(trace).toEqual(['dispose', 'cleanup', 'caught']);
  });
});
