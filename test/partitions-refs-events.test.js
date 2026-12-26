// Public lifecycle partitions, not implementation mocks. These tests run
// unchanged against source, distribution, and a detached installed archive.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { composeRefs, useComposedRefs, composeEventHandlers, ErrorBoundary } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });

function captureThrown(run) {
  try { run(); return { threw: false }; }
  catch (error) { return { threw: true, error }; }
}

describe('ref lifecycle partitions', () => {
  test('configuration validation is complete before any ref is attached', () => {
    const seen = [];
    const object = { current: 'untouched' };
    expect(() => composeRefs(value => { seen.push(value); }, object, 'legacy')).toThrow(TypeError);
    expect(seen).toEqual([]);
    expect(object.current).toBe('untouched');
  });

  test('native DOM attachment order and callback cleanup order follow ref slots', () => {
    const events = [];
    const object = { current: null };
    const ref = composeRefs(
      node => { events.push(['first', node]); return () => events.push(['first-cleanup', object.current]); },
      object,
      node => { events.push(['last', object.current === node]); return () => events.push(['last-cleanup', object.current]); },
    );
    const view = render(<input ref={ref} />);
    const node = screen.getByRole('textbox');
    expect(events).toEqual([['first', node], ['last', true]]);
    view.unmount();
    expect(events).toEqual([['first', node], ['last', true], ['first-cleanup', node], ['last-cleanup', null]]);
  });

  test.each([undefined, null, false, 12, { not: 'a disposer' }])(
    'a callback return of %p uses null detachment rather than invoking the return value', result => {
      const values = [];
      const ref = composeRefs(node => { values.push(node); return result; });
      const node = {};
      ref(node); ref(null); ref(null);
      expect(values).toEqual([node, null]);
    },
  );

  test('detaching with undefined releases a currently attached node', () => {
    const object = { current: null };
    const ref = composeRefs(object);
    ref({}); ref(undefined);
    expect(object.current).toBeNull();
  });

  test('old disposers cannot clear a later attachment after an explicit detach', () => {
    const object = { current: null };
    const ref = composeRefs(object);
    const first = ref({});
    ref(null);
    const second = {};
    ref(second);
    first?.();
    expect(object.current).toBe(second);
    ref(null);
  });

  test('separate compositions maintain independent cleanup ownership', () => {
    const a = { current: null }; const b = { current: null };
    const first = composeRefs(a); const second = composeRefs(b);
    const nodeA = {}; const nodeB = {};
    first(nodeA); second(nodeB); first(null);
    expect(a.current).toBeNull(); expect(b.current).toBe(nodeB);
    second(null); expect(b.current).toBeNull();
  });

  test('nested compositions close both inner and outer destinations exactly once', () => {
    const a = { current: null }; const b = { current: null }; const values = [];
    const inner = composeRefs(a, node => { values.push(node); });
    const outer = composeRefs(inner, b);
    const node = {}; outer(node); outer(null); inner(null); outer(null);
    expect(values).toEqual([node, null]); expect(a.current).toBeNull(); expect(b.current).toBeNull();
  });

  test('repeated destination slots retain independent callback lifecycles', () => {
    let attached = 0; let released = 0;
    const callback = () => { attached++; return () => { released++; }; };
    const ref = composeRefs(callback, callback);
    ref({}); ref(null); ref(null);
    expect(attached).toBe(2); expect(released).toBe(2);
  });

  test.each([null, false, 0, 'attachment failure'])('attachment failure %p rolls back earlier refs and skips later refs', error => {
    const object = { current: null }; const calls = [];
    const ref = composeRefs(object, () => { throw error; }, () => { calls.push('late'); });
    const result = captureThrown(() => ref({}));
    expect(result).toEqual({ threw: true, error });
    expect(object.current).toBeNull(); expect(calls).toEqual([]);
    expect(() => ref(null)).not.toThrow();
  });

  test('a composition can attach successfully after a failed attachment was rolled back', () => {
    const object = { current: null }; let fail = true; let releases = 0;
    const ref = composeRefs(object, () => {
      if (fail) throw new Error('first attachment');
      return () => { releases++; };
    });
    expect(() => ref({})).toThrow('first attachment');
    fail = false; const node = {};
    ref(node); expect(object.current).toBe(node);
    ref(null); expect(object.current).toBeNull(); expect(releases).toBe(1);
  });

  test('a throwing object-ref detach still releases subsequent callbacks', () => {
    const error = new Error('read only now'); let current; let closed = 0;
    const object = { get current() { return current; }, set current(node) { if (node === null) throw error; current = node; } };
    const ref = composeRefs(object, () => () => { closed++; });
    ref({});
    expect(captureThrown(() => ref(null))).toEqual({ threw: true, error });
    expect(closed).toBe(1);
    expect(() => ref(null)).not.toThrow();
  });

  test('first of multiple cleanup failures wins after all cleanup attempts', () => {
    const first = Object.freeze(new Error('first'));
    const second = new Error('second'); const order = [];
    const ref = composeRefs(
      () => () => { order.push(1); throw first; },
      () => () => { order.push(2); throw second; },
      () => () => { order.push(3); },
    );
    ref({});
    expect(captureThrown(() => ref(null))).toEqual({ threw: true, error: first });
    expect(order).toEqual([1, 2, 3]);
  });

  test('a failed release prevents attaching the replacement node but permits a later retry', () => {
    const object = { current: null }; let fail = true;
    const ref = composeRefs(object, () => () => { if (fail) throw new Error('detach'); });
    ref({}); const second = {};
    expect(() => ref(second)).toThrow('detach'); expect(object.current).toBeNull();
    fail = false; ref(second); expect(object.current).toBe(second); ref(null);
  });

  test('null-prototype object refs are accepted and never need prototype methods', () => {
    const object = Object.assign(Object.create(null), { current: null });
    const node = {}; const ref = composeRefs(object);
    ref(node); expect(object.current).toBe(node); ref(null); expect(object.current).toBeNull();
  });
});

describe('memoized ref-slot transitions', () => {
  test('optional slots may change null -> callback -> null without replacing the DOM node', () => {
    const seen = []; const identities = []; const callback = node => { seen.push(node); };
    function View({ external }) {
      const internal = React.useRef(null);
      const ref = useComposedRefs(internal, external);
      identities.push(ref);
      return <input ref={ref} defaultValue="initial" />;
    }
    const view = render(<View external={null} />); const node = screen.getByRole('textbox');
    fireEvent.change(node, { target: { value: 'edited' } });
    view.rerender(<View external={callback} />);
    view.rerender(<View external={null} />);
    expect(screen.getByRole('textbox')).toBe(node); expect(node.value).toBe('edited');
    expect(seen).toEqual([node, null]); expect(identities[0]).not.toBe(identities[1]);
  });

  test('reordering a fixed number of slots reattaches in the new order', () => {
    const seen = [];
    const a = node => { seen.push(['a', node]); }; const b = node => { seen.push(['b', node]); };
    function View({ reversed }) { return <input ref={useComposedRefs(...(reversed ? [b, a] : [a, b]))} />; }
    const view = render(<View reversed={false} />); const node = screen.getByRole('textbox');
    view.rerender(<View reversed />);
    expect(seen).toEqual([['a', node], ['b', node], ['a', null], ['b', null], ['b', node], ['a', node]]);
  });

  test.each([[1, 2], [2, 1], [0, 1], [1, 0]])('changing arity from %i to %i is rejected and old refs are released', (from, to) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const objects = Array.from({ length: 2 }, () => ({ current: null }));
    function View({ count }) { return <input ref={useComposedRefs(...objects.slice(0, count))} />; }
    const view = render(<ErrorBoundary fallback="invalid slots"><View count={from} /></ErrorBoundary>);
    view.rerender(<ErrorBoundary fallback="invalid slots"><View count={to} /></ErrorBoundary>);
    expect(screen.getByText('invalid slots')).toBeTruthy();
    expect(objects.every(ref => ref.current === null)).toBe(true);
  });

  test('independent hook instances do not reuse each others composed callbacks', () => {
    const identities = []; const one = { current: null }; const two = { current: null };
    function View({ dest }) { const ref = useComposedRefs(dest); identities.push(ref); return <input ref={ref} />; }
    const view = render(<><View dest={one} /><View dest={two} /></>);
    expect(identities[0]).not.toBe(identities[1]); expect(one.current).not.toBe(two.current);
    view.unmount(); expect(one.current).toBeNull(); expect(two.current).toBeNull();
  });
});

describe('event composition partitions', () => {
  test.each([undefined, null])('nullish handlers %p produce a usable no-op', missing => {
    const handler = composeEventHandlers(missing, missing);
    expect(handler(new Event('test'))).toBeUndefined();
  });

  test('consumer-only composition does not inspect defaultPrevented', () => {
    const error = new Error('must not inspect'); let seen;
    const event = { get defaultPrevented() { throw error; } };
    composeEventHandlers(value => { seen = value; }, null)(event);
    expect(seen).toBe(event);
  });

  test('explicit cancellation bypass does not inspect defaultPrevented', () => {
    let called = false;
    const event = { get defaultPrevented() { throw new Error('must not read'); } };
    composeEventHandlers(null, () => { called = true; }, { checkDefaultPrevented: false })(event);
    expect(called).toBe(true);
  });

  test('stopPropagation alone does not cancel internal behavior', () => {
    const order = [];
    render(<div onClick={() => order.push('ancestor')}><button onClick={composeEventHandlers(
      event => { order.push('consumer'); event.stopPropagation(); }, () => order.push('internal'),
    )}>run</button></div>);
    fireEvent.click(screen.getByRole('button'));
    expect(order).toEqual(['consumer', 'internal']);
  });

  test.each([true, false])('native event cancellation respects cancelable=%p', cancelable => {
    const event = new Event('test', { cancelable }); let ran = false;
    composeEventHandlers(e => e.preventDefault(), () => { ran = true; })(event);
    expect(event.defaultPrevented).toBe(cancelable); expect(ran).toBe(!cancelable);
  });

  test('an already-canceled event still reaches the consumer first', () => {
    const event = new Event('test', { cancelable: true }); event.preventDefault();
    const calls = [];
    composeEventHandlers(() => calls.push('consumer'), () => calls.push('internal'))(event);
    expect(calls).toEqual(['consumer']);
  });

  test('the receiver and all arguments survive nested composition', () => {
    const receiver = {}; const event = Object.freeze({ defaultPrevented: false }); const extra = Symbol('argument'); const seen = [];
    const record = function (...args) { seen.push({ receiver: this, args }); };
    composeEventHandlers(composeEventHandlers(record, record), record).call(receiver, event, extra, 0);
    expect(seen).toEqual(Array.from({ length: 3 }, () => ({ receiver, args: [event, extra, 0] })));
  });

  test('nested cancellation prevents every remaining internal handler', () => {
    const calls = []; const event = new Event('test', { cancelable: true });
    composeEventHandlers(composeEventHandlers(e => { calls.push(1); e.preventDefault(); }, () => calls.push(2)), () => calls.push(3))(event);
    expect(calls).toEqual([1]);
  });

  test.each([null, 0, 'false', {}, () => true])('invalid cancellation flag %p fails during composition', flag => {
    expect(() => composeEventHandlers(null, null, { checkDefaultPrevented: flag })).toThrow(TypeError);
  });

  test.each([undefined, null, false, 0])('consumer thrown value %p is preserved without running internal behavior', error => {
    let ran = false;
    const handler = composeEventHandlers(() => { throw error; }, () => { ran = true; });
    expect(captureThrown(() => handler({}))).toEqual({ threw: true, error }); expect(ran).toBe(false);
  });

  test('an asynchronous consumer cannot retroactively cancel completed synchronous behavior', async () => {
    const event = new Event('test', { cancelable: true }); const calls = [];
    let continueConsumer;
    const wait = new Promise(resolve => { continueConsumer = resolve; });
    const handler = composeEventHandlers(async e => { await wait; e.preventDefault(); calls.push('later'); }, () => calls.push('internal'));
    handler(event); expect(calls).toEqual(['internal']);
    await act(async () => continueConsumer());
    expect(calls).toEqual(['internal', 'later']); expect(event.defaultPrevented).toBe(true);
  });
});
