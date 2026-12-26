// Error recovery and resource ownership exercised through real React renders.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Container, ErrorBoundary, withPersistence } from 'go-react';
afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const silentLogger = { error() {}, warn() {} };
function Broken({ broken }) { if (broken) throw new Error('broken'); return <span>healthy</span>; }

describe('ErrorBoundary recovery API', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  test('FallbackComponent renders its own hooks and takes precedence over fallback', () => {
    function Fallback({ error, reset }) {
      const [count, setCount] = React.useState(0);
      return <button onClick={() => setCount(count + 1)}>{error.message}:{count}:{typeof reset}</button>;
    }
    render(<ErrorBoundary FallbackComponent={Fallback} fallback="unused"><Broken broken /></ErrorBoundary>);
    const button = screen.getByRole('button'); fireEvent.click(button);
    expect(button.textContent).toBe('broken:1:function'); expect(screen.queryByText('unused')).toBeNull();
  });
  test('changed reset keys recover an errored boundary and preserve lifecycle notifications', () => {
    const resets = []; let updates = 0;
    const view = render(<ErrorBoundary resetKeys={['a']} fallback="failed" onReset={d => resets.push(d)} onUpdate={() => updates++}><Broken broken /></ErrorBoundary>);
    expect(screen.getByText('failed')).toBeTruthy();
    view.rerender(<ErrorBoundary resetKeys={['b']} fallback="failed" onReset={d => resets.push(d)} onUpdate={() => updates++}><Broken /></ErrorBoundary>);
    expect(screen.getByText('healthy')).toBeTruthy(); expect(resets).toHaveLength(1);
    expect(resets[0]).toMatchObject({ reason: 'keys', previous: ['a'], next: ['b'] });
    expect(resets[0].error.message).toBe('broken'); expect(updates).toBeGreaterThan(0);
  });
  test('healthy key changes preserve descendant state and never notify reset', () => {
    const resets = [];
    function Child() { const [count, setCount] = React.useState(0); return <button onClick={() => setCount(count + 1)}>{count}</button>; }
    const view = render(<ErrorBoundary resetKeys={['a']} onReset={v => resets.push(v)}><Child /></ErrorBoundary>);
    const button = screen.getByRole('button'); fireEvent.click(button);
    view.rerender(<ErrorBoundary resetKeys={['b']} onReset={v => resets.push(v)}><Child /></ErrorBoundary>);
    expect(screen.getByRole('button')).toBe(button); expect(button.textContent).toBe('1'); expect(resets).toEqual([]);
  });
  test('manual reset notifies before retrying and no-ops on a healthy boundary', () => {
    const ref = React.createRef(); const calls = []; let broken = true;
    function Child() { calls.push('render'); if (broken) throw new Error('manual'); return <span>recovered</span>; }
    render(<ErrorBoundary ref={ref} fallback="failed" onReset={details => { expect(details.reason).toBe('imperative'); calls.push('reset'); broken = false; }}><Child /></ErrorBoundary>);
    calls.length = 0; act(() => ref.current.reset());
    expect(calls).toEqual(['reset', 'render']); expect(screen.getByText('recovered')).toBeTruthy();
    calls.length = 0; act(() => ref.current.reset()); expect(calls).toEqual([]);
  });
  test('Object.is comparison keeps NaN stable and recognizes signed-zero changes', () => {
    const onReset = jest.fn(); const ref = React.createRef();
    const view = render(<ErrorBoundary ref={ref} resetKeys={[NaN, 0]} onReset={onReset} fallback="failed"><Broken broken /></ErrorBoundary>);
    view.rerender(<ErrorBoundary ref={ref} resetKeys={[NaN, 0]} onReset={onReset} fallback="failed"><Broken /></ErrorBoundary>);
    expect(onReset).not.toHaveBeenCalled(); expect(screen.getByText('failed')).toBeTruthy();
    view.rerender(<ErrorBoundary ref={ref} resetKeys={[NaN, -0]} onReset={onReset} fallback="failed"><Broken /></ErrorBoundary>);
    expect(onReset).toHaveBeenCalledTimes(1); expect(screen.getByText('healthy')).toBeTruthy();
  });
  test('does not auto-reset the first failure occurring on the same key-changing render', () => {
    const onReset = jest.fn();
    const view = render(<ErrorBoundary resetKeys={['a']} onReset={onReset} fallback="failed"><Broken /></ErrorBoundary>);
    view.rerender(<ErrorBoundary resetKeys={['b']} onReset={onReset} fallback="failed"><Broken broken /></ErrorBoundary>);
    expect(screen.getByText('failed')).toBeTruthy(); expect(onReset).not.toHaveBeenCalled();
  });
  test('adding/removing reset keys resets but absent and empty arrays are equivalent', () => {
    const ref = React.createRef(); const onReset = jest.fn();
    const view = render(<ErrorBoundary ref={ref} onReset={onReset} fallback="failed"><Broken broken /></ErrorBoundary>);
    view.rerender(<ErrorBoundary ref={ref} resetKeys={[]} onReset={onReset} fallback="failed"><Broken /></ErrorBoundary>);
    expect(onReset).not.toHaveBeenCalled();
    view.rerender(<ErrorBoundary ref={ref} resetKeys={['a']} onReset={onReset} fallback="failed"><Broken /></ErrorBoundary>);
    expect(onReset).toHaveBeenCalledTimes(1); expect(screen.getByText('healthy')).toBeTruthy();
  });
  test('onReset failures propagate without silently clearing the error', () => {
    const ref = React.createRef(); const error = new Error('reset failed');
    render(<ErrorBoundary ref={ref} fallback="failed" onReset={() => { throw error; }}><Broken broken /></ErrorBoundary>);
    expect(() => ref.current.reset()).toThrow(error); expect(ref.current.state.hasError).toBe(true);
  });
});

describe('withPersistence keyed resources', () => {
  test('key resolver receives caller props, and resource changes never show the previous data', async () => {
    const pending = { a: deferred(), b: deferred() }; const renders = []; const loads = [];
    const View = withPersistence(({ documentId, value }) => { renders.push([documentId, value]); return <input aria-label={documentId} defaultValue={value} />; }, {
      storageKey: props => props.documentId, load: key => { loads.push(key); return pending[key].promise; }, placeholder: 'loading',
    });
    const view = render(<View documentId="a" />);
    await act(async () => pending.a.resolve({ value: 'A' })); const first = screen.getByRole('textbox');
    fireEvent.change(first, { target: { value: 'edited A' } });
    view.rerender(<View documentId="b" />);
    expect(screen.queryByRole('textbox')).toBeNull(); expect(screen.getByText('loading')).toBeTruthy();
    await act(async () => pending.b.resolve({ value: 'B' }));
    expect(screen.getByRole('textbox').value).toBe('B'); expect(screen.getByRole('textbox')).not.toBe(first);
    expect(loads).toEqual(['a', 'b']); expect(renders).not.toContainEqual(['b', 'A']);
  });
  test('same resolved key preserves state, callback identity and avoids another load', async () => {
    const callbacks = []; let loads = 0;
    const View = withPersistence(({ onSave, label, value }) => { callbacks.push(onSave); return <input aria-label={label} defaultValue={value} />; }, {
      storageKey: () => 'fixed', load: () => { loads++; return { value: 'loaded' }; },
    });
    let view; await act(async () => { view = render(<View label="first" />); });
    const input = screen.getByRole('textbox'); fireEvent.change(input, { target: { value: 'user edit' } });
    view.rerender(<View label="second" />);
    expect(screen.getByRole('textbox')).toBe(input); expect(input.value).toBe('user edit');
    expect(callbacks[1]).toBe(callbacks[0]); expect(loads).toBe(1);
  });
  test('late A load cannot replace current B; A->B->A starts a fresh owner', async () => {
    const firstA = deferred(); const b = deferred(); const secondA = deferred(); let aCount = 0;
    const View = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: ({ id }) => id, load: key => key === 'b' ? b.promise : (++aCount === 1 ? firstA.promise : secondA.promise), placeholder: 'loading',
    });
    const view = render(<View id="a" />); view.rerender(<View id="b" />);
    await act(async () => b.resolve({ value: 'B' })); expect(screen.getByText('B')).toBeTruthy();
    await act(async () => firstA.resolve({ value: 'obsolete A' })); expect(screen.queryByText('obsolete A')).toBeNull();
    view.rerender(<View id="a" />); expect(screen.getByText('loading')).toBeTruthy();
    await act(async () => secondA.resolve({ value: 'new A' })); expect(screen.getByText('new A')).toBeTruthy();
  });
  test('saved callbacks and failures remain bound to their original key', async () => {
    const handlers = {}; const saved = []; const failures = []; const error = new Error('save');
    const View = withPersistence(({ id, onSave }) => { handlers[id] = onSave; return <span>{id}</span>; }, {
      storageKey: ({ id }) => id, load: () => ({}), save: (key, data) => { saved.push([key, data]); if (key === 'a') throw error; },
      onError: (error, details) => failures.push([error, details]),
    });
    let view; await act(async () => { view = render(<View id="a" logger={silentLogger} />); });
    await act(async () => view.rerender(<View id="b" logger={silentLogger} />));
    expect(await handlers.a('old edit')).toBe(false); expect(await handlers.b('new edit')).toBe(true);
    expect(saved).toEqual([['a', 'old edit'], ['b', 'new edit']]);
    expect(failures).toEqual([[error, { operation: 'save', storageKey: 'a' }]]);
  });
  test('obsolete error retry cannot reload the new resource', async () => {
    let retryA; const loads = [];
    const View = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: ({ id }) => id, load: key => { loads.push(key); if (key === 'a') throw new Error('a'); return { value: 'B' }; },
      errorFallback: ({ retry }) => { retryA = retry; return 'failed A'; },
    });
    let view; await act(async () => { view = render(<View id="a" logger={silentLogger} />); });
    await act(async () => view.rerender(<View id="b" logger={silentLogger} />));
    await act(async () => retryA()); expect(loads).toEqual(['a', 'b']); expect(screen.getByText('B')).toBeTruthy();
  });
  test('mapLoadedProps protects caller identity and updates using current caller props', async () => {
    const data = { id: 'stored id', text: 'saved' }; let observed;
    const View = withPersistence(props => { observed = props; return <span>{props.initialData.text}</span>; }, {
      storageKey: ({ id }) => id, load: () => data,
      mapLoadedProps: (loaded, props, context) => ({ initialData: loaded, label: `${props.label}:${context.storageKey}` }),
    });
    let view; await act(async () => { view = render(<View id="actual" label="first" />); });
    expect(observed.id).toBe('actual'); expect(observed.initialData).toBe(data); expect(observed.label).toBe('first:actual');
    view.rerender(<View id="actual" label="second" />); expect(observed.label).toBe('second:actual');
  });
  test.each([null, undefined])('nullish mapped props %p deliberately inject nothing', async mapped => {
    const View = withPersistence(({ value }) => <span>{value}</span>, { storageKey: 'test', load: () => ({ value: 'stored' }), mapLoadedProps: () => mapped });
    await act(async () => render(<View value="caller" />)); expect(screen.getByText('caller')).toBeTruthy();
  });
  test('mapping errors are render errors and not reported as storage failures', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); let reports = 0;
    const View = withPersistence(() => null, { storageKey: 'test', load: () => ({}), mapLoadedProps: () => { throw new Error('map'); }, onError: () => reports++ });
    await act(async () => render(<ErrorBoundary fallback="render failed"><View /></ErrorBoundary>));
    expect(screen.getByText('render failed')).toBeTruthy(); expect(reports).toBe(0);
  });
  test('resolved keys must be strings; resolver errors remain render errors', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const View = withPersistence(() => null, { storageKey: () => undefined, load: () => ({}) });
    render(<ErrorBoundary fallback="invalid key"><View /></ErrorBoundary>); expect(screen.getByText('invalid key')).toBeTruthy();
  });
  test('invalid loaded-prop mapper configuration fails before mounting', () => {
    expect(() => withPersistence(() => null, { storageKey: 'draft', mapLoadedProps: true })).toThrow(TypeError);
  });
  test('independent instances do not share retry or data state', async () => {
    const View = withPersistence(({ value }) => <span>{value}</span>, { storageKey: ({ id }) => id, load: key => ({ value: key }) });
    await act(async () => render(<><View id="a" /><View id="b" /></>));
    expect(screen.getByText('a')).toBeTruthy(); expect(screen.getByText('b')).toBeTruthy();
  });
});

test('ErrorBoundary compares sparse reset-key positions and rejects non-array keys', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const view = render(<ErrorBoundary resetKeys={new Array(1)} fallback="failed"><Broken broken /></ErrorBoundary>);
  view.rerender(<ErrorBoundary resetKeys={['new']} fallback="failed"><Broken /></ErrorBoundary>);
  expect(screen.getByText('healthy')).toBeTruthy();
  cleanup();
  expect(() => render(<ErrorBoundary resetKeys="not-array"><span /></ErrorBoundary>)).toThrow(TypeError);
});

test('a storage error reaches the current logger even if its method shadows call', async () => {
  const failure = new Error('load failed');
  const reports = [];
  function report(message, error) {
    reports.push([this, message, error]);
  }
  report.call = null;
  const logger = { error: report };
  const Editor = withPersistence(() => null, {
    storageKey: 'note',
    load() { throw failure; },
    errorFallback: 'Load failed'
  });
  render(<Editor logger={logger} />);
  await screen.findByText('Load failed');
  expect(reports).toEqual([[logger, 'Persistence load failed for note.', failure]]);
});

describe('persistence identity and save prop ownership', () => {
  function Editor({ onSave, ...props }) {
    return <Container {...props}><button onClick={() => onSave('edit')}>Save</button></Container>;
  }

  test('updates reach the caller and only the save button writes to storage', async () => {
    const errors = jest.spyOn(console, 'error');
    const saved = [], updates = [];
    const View = withPersistence(Editor, {
      storageKey: 'draft', load: () => ({}), save: (key, data) => saved.push([key, data])
    });
    const onUpdate = event => updates.push(event.type);
    const view = render(<View title="before" onUpdate={onUpdate} />);
    const button = await screen.findByRole('button');
    view.rerender(<View title="after" onUpdate={onUpdate} />);
    expect(updates).toEqual(['update']);
    expect(saved).toEqual([]);
    fireEvent.click(button);
    expect(saved).toEqual([['draft', 'edit']]);
    expect(errors).not.toHaveBeenCalled();
  });

  test('even named and memoised components require explicit storage identity', () => {
    expect(() => withPersistence(Editor)).toThrow(/storageKey/);
    expect(() => withPersistence(React.memo(Editor), {})).toThrow(/storageKey/);
  });

  test.each([null, undefined, 42, false, {}, '', ' \t\n'])('invalid fixed key %p fails before loading', storageKey => {
    const load = jest.fn();
    expect(() => withPersistence(Editor, { storageKey, load })).toThrow(/storageKey/);
    expect(load).not.toHaveBeenCalled();
  });

  test('memoised editors keep separate records even with the same display name', async () => {
    const records = new Map([['draft:1', { text: 'first' }], ['draft:2', { text: 'second' }]]);
    function Note({ text, onSave }) {
      return <button onClick={() => onSave({ text: 'edit' })}>{text}</button>;
    }
    const persist = storageKey => withPersistence(React.memo(Note), {
      storageKey, load: key => records.get(key), save: (key, data) => records.set(key, data)
    });
    const First = persist('draft:1'), Second = persist('draft:2');
    render(<><First /><Second /></>);
    fireEvent.click(await screen.findByText('first'));
    expect(screen.getByText('second')).toBeTruthy();
    expect([...records]).toEqual([['draft:1', { text: 'edit' }], ['draft:2', { text: 'second' }]]);
  });

  test.each([
    [{ onSaveProp: 'commit' }, 'commit'],
    [{ onUpdateProp: 'onUpdate' }, 'onUpdate'],
    [{ onSaveProp: 'commit', onUpdateProp: 'commit' }, 'commit']
  ])('reserves only the configured save callback with %p', async (config, name) => {
    const saved = [], original = jest.fn();
    let props;
    const View = withPersistence(input => { props = input; return null; }, {
      ...config, storageKey: 'draft', load: () => ({ [name]: original }),
      save: (key, value) => saved.push([key, value])
    });
    await act(async () => render(<View onSave={original} {...{ [name]: original }} />));
    expect(props.onSave).toBe(original);
    expect(await props[name]('saved')).toBe(true);
    expect(saved).toEqual([['draft', 'saved']]);
    expect(original).not.toHaveBeenCalled();
  });

  test.each([
    { onSaveProp: 'save', onUpdateProp: 'update' },
    { onSaveProp: null }, { onUpdateProp: 1 }, { onSaveProp: '  ' }, { onUpdateProp: '' },
    { onSaveProp: 'ref' }, { onUpdateProp: 'key' }
  ])('rejects conflicting or unusable callback names %p', options => {
    expect(() => withPersistence(Editor, { storageKey: 'draft', ...options })).toThrow(/onSaveProp|onUpdateProp/);
  });
});
