// Controlled promise schedules; no arbitrary sleeps, network, or timer races.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { withPersistence, ErrorBoundary } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const quiet = Object.freeze({ warn() {}, error() {} });
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
function Broken({ error, fail = true }) { if (fail) throw error; return <span>recovered</span>; }

describe('persistence load ownership across completion schedules', () => {
  const orders = [
    { order: ['a', 'b', 'c'] }, { order: ['a', 'c', 'b'] },
    { order: ['b', 'a', 'c'] }, { order: ['b', 'c', 'a'] },
    { order: ['c', 'a', 'b'] }, { order: ['c', 'b', 'a'] },
  ];
  test.each(orders)('completion order $order keeps only the latest resource authoritative for all 8 success/failure patterns', async ({ order }) => {
    for (let mask = 0; mask < 8; mask++) {
      const requests = { a: deferred(), b: deferred(), c: deferred() };
      const errors = { a: new Error('A'), b: new Error('B'), c: new Error('C') };
      const reports = []; const rendered = []; const loaded = [];
      const View = withPersistence(({ id, value }) => { rendered.push([id, value]); return <output>{value}</output>; }, {
        storageKey: ({ id }) => id,
        load: key => { loaded.push(key); return requests[key].promise; },
        placeholder: <span>waiting</span>,
        errorFallback: ({ storageKey }) => <span>failed:{storageKey}</span>,
        onError: (error, details) => reports.push([error, details]),
      });
      const view = render(<View id="a" logger={quiet} />);
      view.rerender(<View id="b" logger={quiet} />); view.rerender(<View id="c" logger={quiet} />);
      let cFinished = false;
      for (const key of order) {
        const rejected = Boolean(mask & (1 << ['a', 'b', 'c'].indexOf(key)));
        await act(async () => { if (rejected) requests[key].reject(errors[key]); else requests[key].resolve({ value: key.toUpperCase() }); });
        if (key === 'c') cFinished = true;
        if (!cFinished) expect(screen.getByText('waiting')).toBeTruthy();
        else expect(screen.getByText(mask & 4 ? 'failed:c' : 'C')).toBeTruthy();
        expect(screen.queryByText('A')).toBeNull(); expect(screen.queryByText('B')).toBeNull();
      }
      expect(loaded).toEqual(['a', 'b', 'c']);
      expect(reports).toEqual(mask & 4 ? [[errors.c, { operation: 'load', storageKey: 'c' }]] : []);
      expect(rendered.every(([id, value]) => id === 'c' && value === 'C')).toBe(true);
      view.unmount();
    }
  });

  test('a stale failure from the first A cannot affect a newly mounted A with the same key', async () => {
    const first = deferred(); const last = deferred(); let count = 0; const reports = [];
    const View = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: ({ id }) => id,
      load: key => key === 'b' ? { value: 'B' } : (++count === 1 ? first.promise : last.promise),
      onError: error => reports.push(error), placeholder: 'waiting',
    });
    const view = render(<View id="a" logger={quiet} />);
    await act(async () => view.rerender(<View id="b" logger={quiet} />));
    view.rerender(<View id="a" logger={quiet} />);
    await act(async () => first.reject(new Error('obsolete first A')));
    expect(screen.getByText('waiting')).toBeTruthy(); expect(reports).toEqual([]);
    await act(async () => last.resolve({ value: 'new A' })); expect(screen.getByText('new A')).toBeTruthy();
  });

  test('overlapping retries retain only the newest attempt for the same resource', async () => {
    const second = deferred(); const third = deferred(); const reports = []; let calls = 0; let retry;
    const View = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: 'same', load: () => { calls++; if (calls === 1) throw new Error('first load'); return calls === 2 ? second.promise : third.promise; },
      onError: error => reports.push(error.message), placeholder: 'waiting',
      errorFallback: context => { retry = context.retry; return 'failed'; },
    });
    await act(async () => render(<View logger={quiet} />));
    const retainedRetry = retry;
    await act(async () => retainedRetry()); await act(async () => retainedRetry());
    expect(calls).toBe(3);
    await act(async () => third.resolve({ value: 'latest' }));
    await act(async () => second.reject(new Error('obsolete retry')));
    expect(screen.getByText('latest')).toBeTruthy(); expect(reports).toEqual(['first load']);
  });

  test('same-key concurrent component instances never share load/error state', async () => {
    const requests = [deferred(), deferred()]; let calls = 0;
    const View = withPersistence(({ label, value }) => <output aria-label={label}>{value}</output>, {
      storageKey: 'same', load: () => requests[calls++].promise, errorFallback: 'failed instance', placeholder: 'waiting',
    });
    render(<><View label="one" logger={quiet} /><View label="two" logger={quiet} /></>);
    await act(async () => requests[1].resolve({ value: 'second value' }));
    await act(async () => requests[0].reject(new Error('first failed')));
    expect(screen.getByLabelText('two').textContent).toBe('second value'); expect(screen.getByText('failed instance')).toBeTruthy();
    expect(screen.queryByLabelText('one')).toBeNull();
  });

  test('unmount releases the forwarded ref while later completions stay invisible', async () => {
    const next = deferred(); const ref = React.createRef(); const ignored = React.createRef();
    const Input = React.forwardRef(({ defaultValue }, forwardedRef) => <input ref={forwardedRef} defaultValue={defaultValue} />);
    const View = withPersistence(Input, { storageKey: ({ id }) => id, forwardRef: true,
      load: key => key === 'a' ? { defaultValue: 'A', ref: ignored } : next.promise, placeholder: 'waiting' });
    let view; await act(async () => { view = render(<View id="a" ref={ref} logger={quiet} />); });
    const node = screen.getByRole('textbox'); expect(ref.current).toBe(node); expect(ignored.current).toBeNull();
    view.rerender(<View id="b" ref={ref} logger={quiet} />); expect(ref.current).toBeNull();
    view.unmount(); await act(async () => next.resolve({ defaultValue: 'B' }));
    expect(ref.current).toBeNull(); expect(screen.queryByRole('textbox')).toBeNull();
  });

  test.each([0, false, null, {}, Symbol('key'), '', ' \t\n'])('an invalid resolved key %p fails before starting I/O', key => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); let loads = 0; let caught;
    const View = withPersistence(() => null, { storageKey: () => key, load: () => { loads++; return {}; } });
    render(<ErrorBoundary fallback="invalid key" onCatch={event => { caught = event.detail.error; }}><View /></ErrorBoundary>);
    expect(screen.getByText('invalid key')).toBeTruthy(); expect(caught).toBeInstanceOf(TypeError); expect(loads).toBe(0);
  });

  test('a nonblank key keeps its exact identity through load and save', async () => {
    const keys = []; let save;
    const View = withPersistence(({ onSave }) => { save = onSave; return <span>ready</span>; }, {
      storageKey: () => ' draft ', load: key => { keys.push(['load', key]); return {}; }, save: (key, data) => keys.push(['save', key, data]),
    });
    await act(async () => render(<View logger={quiet} />));
    expect(await save(0)).toBe(true); expect(keys).toEqual([['load', ' draft '], ['save', ' draft ', 0]]);
  });

  test('a resolver exception remains a render failure rather than a storage notification', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('key resolver'); let reports = 0; let loads = 0; let caught;
    const View = withPersistence(() => null, { storageKey: () => { throw error; }, load: () => { loads++; return {}; }, onError: () => { reports++; } });
    render(<ErrorBoundary fallback="resolver failed" onCatch={event => { caught = event.detail.error; }}><View /></ErrorBoundary>);
    expect(caught).toBe(error); expect(reports).toBe(0); expect(loads).toBe(0);
  });
});

describe('persistence save and mapping partitions', () => {
  test('overlapping saves start immediately and resolve independently out of order', async () => {
    const first = deferred(); const second = deferred(); const starts = []; const reports = []; let update;
    const View = withPersistence(({ onSave }) => { update = onSave; return <input defaultValue="editor" />; }, {
      storageKey: 'document', load: () => ({}), save: (key, data) => { starts.push([key, data]); return data === 1 ? first.promise : second.promise; },
      onError: (error, details) => reports.push([error, details]),
    });
    await act(async () => render(<View logger={quiet} />));
    const node = screen.getByRole('textbox'); fireEvent.change(node, { target: { value: 'unsaved edit' } });
    const one = update(1); const two = update(2);
    expect(starts).toEqual([['document', 1], ['document', 2]]);
    second.resolve({ server: 'accepted' }); expect(await two).toBe(true);
    const error = new Error('first failed'); first.reject(error); expect(await one).toBe(false);
    expect(reports).toEqual([[error, { operation: 'save', storageKey: 'document' }]]);
    expect(screen.getByRole('textbox')).toBe(node); expect(node.value).toBe('unsaved edit');
  });

  test.each([undefined, null, false, 0, 'saved', { response: true }])('resolved save value %p means completion, not replacement props', async result => {
    let update; let received;
    const View = withPersistence(props => { update = props.onSave; received = props.value; return null; }, {
      storageKey: 'key', load: () => ({ value: 'initial' }), save: () => result,
    });
    await act(async () => { render(<View logger={quiet} />); });
    expect(await update('payload')).toBe(true); expect(received).toBe('initial');
  });

  test('a save retained after unmount remains bound to its key and reports its own failure', async () => {
    const pending = deferred(); const reports = []; let update; let savedKey;
    const View = withPersistence(({ onSave }) => { update = onSave; return null; }, {
      storageKey: 'original', load: () => ({}), save: key => { savedKey = key; return pending.promise; },
      onError: (error, details) => reports.push([error, details]),
    });
    let view; await act(async () => { view = render(<View logger={quiet} />); }); view.unmount();
    const result = update({ edit: true }); const error = new Error('storage'); pending.reject(error);
    expect(await result).toBe(false); expect(savedKey).toBe('original');
    expect(reports).toEqual([[error, { operation: 'save', storageKey: 'original' }]]);
  });

  test('mapping cannot overwrite the injected callback and receives immutable original inputs', async () => {
    const data = Object.freeze({ value: 'stored' }); const wrong = () => { throw new Error('must not call'); }; let observed; let mapped;
    const View = withPersistence(props => { observed = props; return null; }, {
      storageKey: 'key', load: () => data, save: () => {}, onUpdateProp: 'onSave',
      mapLoadedProps: (loaded, caller, context) => { mapped = [loaded, caller, context]; return Object.freeze({ onSave: wrong, value: loaded.value }); },
    });
    await act(async () => render(<View onSave={wrong} value="caller" logger={quiet} />));
    expect(mapped[0]).toBe(data); expect(mapped[1].value).toBe('caller'); expect(mapped[2]).toEqual({ storageKey: 'key' });
    expect(observed.onSave).not.toBe(wrong); expect(await observed.onSave('payload')).toBe(true); expect(observed.value).toBe('stored');
  });

  test('load completion maps against the latest caller props rather than mount-time props', async () => {
    const pending = deferred(); let calls = 0;
    const View = withPersistence(({ value }) => <span>{value}</span>, {
      storageKey: 'same', load: () => { calls++; return pending.promise; },
      mapLoadedProps: (data, props) => ({ value: `${data.value}:${props.label}` }),
    });
    const view = render(<View label="first" logger={quiet} />); view.rerender(<View label="second" logger={quiet} />);
    await act(async () => pending.resolve({ value: 'stored' }));
    expect(screen.getByText('stored:second')).toBeTruthy(); expect(calls).toBe(1);
  });

  test('latest committed logger receives a pending save error without reloading', async () => {
    const pending = deferred(); const logs = []; let updates; let loads = 0;
    const first = { error: () => logs.push('old') }; const next = { error() { logs.push(this === next ? 'new' : 'wrong receiver'); } };
    const View = withPersistence(({ onSave }) => { updates = onSave; return null; }, {
      storageKey: 'key', load: () => { loads++; return {}; }, save: () => pending.promise,
    });
    let view; await act(async () => { view = render(<View logger={first} />); });
    const saved = updates('payload'); view.rerender(<View logger={next} />);
    pending.reject(new Error('late failure')); expect(await saved).toBe(false);
    expect(logs).toEqual(['new']); expect(loads).toBe(1);
  });
});

describe('error boundary recovery partitions', () => {
  beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });

  test.each([undefined, null, false, 0, 'primitive error'])('thrown value %p retains catch metadata and can recover', error => {
    let caught; let context; let ref = React.createRef();
    const view = render(<ErrorBoundary ref={ref} eventContext="scope" fallback="failed" onCatch={(event, value) => { caught = event.detail.error; context = value; }}>
      <Broken error={error} />
    </ErrorBoundary>);
    expect(screen.getByText('failed')).toBeTruthy(); expect(caught).toBe(error); expect(context).toBe('scope');
    view.rerender(<ErrorBoundary ref={ref} fallback="failed"><Broken fail={false} /></ErrorBoundary>);
    act(() => ref.current.reset()); expect(screen.getByText('recovered')).toBeTruthy();
  });

  test('reset key identity is shallow; a new same-shaped object can recover a failed subtree', () => {
    const initial = { id: 1 }; const records = [];
    const view = render(<ErrorBoundary resetKeys={[initial]} onReset={info => records.push(info)} fallback="failed"><Broken error={new Error('initial')} /></ErrorBoundary>);
    view.rerender(<ErrorBoundary resetKeys={[initial]} onReset={info => records.push(info)} fallback="failed"><Broken fail={false} /></ErrorBoundary>);
    expect(screen.getByText('failed')).toBeTruthy(); expect(records).toEqual([]);
    const next = { id: 1 }; view.rerender(<ErrorBoundary resetKeys={[next]} onReset={info => records.push(info)} fallback="failed"><Broken fail={false} /></ErrorBoundary>);
    expect(screen.getByText('recovered')).toBeTruthy(); expect(records[0].previous[0]).toBe(initial); expect(records[0].next[0]).toBe(next);
  });

  test('removing reset keys invokes the latest observer and preserves the original error', () => {
    const error = new Error('failed child'); const calls = []; const ref = React.createRef();
    const view = render(<ErrorBoundary ref={ref} resetKeys={['one']} onReset={() => calls.push('old')} fallback="failed"><Broken error={error} /></ErrorBoundary>);
    view.rerender(<ErrorBoundary ref={ref} resetKeys={null} onReset={info => calls.push(info)} fallback="failed"><Broken fail={false} /></ErrorBoundary>);
    expect(calls).toEqual([{ reason: 'keys', previous: ['one'], next: null, error }]); expect(screen.getByText('recovered')).toBeTruthy();
  });

  test('a failing FallbackComponent is caught by the outer boundary, not by itself', () => {
    const outer = []; const inner = []; const fallbackError = new Error('fallback failed');
    function Fallback() { throw fallbackError; }
    render(<ErrorBoundary fallback="outer" onCatch={event => outer.push(event.detail.error)}>
      <ErrorBoundary FallbackComponent={Fallback} onCatch={event => inner.push(event.detail.error)}><Broken error={new Error('child')} /></ErrorBoundary>
    </ErrorBoundary>);
    expect(screen.getByText('outer')).toBeTruthy(); expect(outer).toContain(fallbackError);
    expect(inner).not.toContain(fallbackError);
  });

  test('manual reset failure preserves error state until an explicit successful retry', () => {
    const ref = React.createRef(); const childError = new Error('child'); const resetError = new Error('reset');
    const view = render(<ErrorBoundary ref={ref} fallback="failed" onReset={() => { throw resetError; }}><Broken error={childError} /></ErrorBoundary>);
    expect(() => ref.current.reset()).toThrow(resetError);
    expect(ref.current.state.error).toBe(childError);
    view.rerender(<ErrorBoundary ref={ref} fallback="failed" onReset={() => {}}><Broken fail={false} /></ErrorBoundary>);
    act(() => ref.current.reset()); expect(screen.getByText('recovered')).toBeTruthy();
  });

  test('a class fallback receives the stable reset callback and current caught error', () => {
    const error = new Error('child'); let seen;
    class Fallback extends React.Component { render() { seen = this.props; return <button onClick={this.props.reset}>retry</button>; } }
    const ref = React.createRef();
    const view = render(<ErrorBoundary ref={ref} FallbackComponent={Fallback}><Broken error={error} /></ErrorBoundary>);
    expect(seen.error).toBe(error); expect(seen.reset).toBe(ref.current.reset);
    view.rerender(<ErrorBoundary ref={ref} FallbackComponent={Fallback}><Broken fail={false} /></ErrorBoundary>);
    fireEvent.click(screen.getByRole('button')); expect(screen.getByText('recovered')).toBeTruthy();
  });
});
