import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { composeRefs, useComposedRefs, composeEventHandlers, findElement, findElements } from 'go-react';
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

describe('composeRefs', () => {
  test('assigns object and callback refs, ignores nullish refs, releases exactly once', () => {
    const node = {}; const object = { current: null }; const seen = [];
    const ref = composeRefs(object, value => { seen.push(value); }, null, undefined);
    const release = ref(node);
    expect(object.current).toBe(node); expect(seen).toEqual([node]);
    if (typeof release === 'function') release(); else ref(null);
    ref(null); if (typeof release === 'function') release();
    expect(object.current).toBeNull(); expect(seen).toEqual([node, null]);
  });
  test('uses callback cleanup instead of also calling it with null', () => {
    const nodes = []; const closed = [];
    const ref = composeRefs(node => { nodes.push(node); return () => closed.push(node); });
    const first = {}; const second = {};
    const oldRelease = ref(first); ref(second);
    if (typeof oldRelease === 'function') oldRelease();
    expect(nodes).toEqual([first, second]); expect(closed).toEqual([first]);
    ref(null); expect(closed).toEqual([first, second]);
  });
  test('React 18 receives no cleanup return but constituent cleanup is retained', () => {
    jest.replaceProperty(React, 'version', '18.3.1');
    let closed = 0;
    const ref = composeRefs(() => () => { closed++; });
    expect(ref({})).toBeUndefined(); ref(null); expect(closed).toBe(1);
  });
  test('React 19 cleanup is callable and idempotent', () => {
    jest.replaceProperty(React, 'version', '19.2.8');
    const object = { current: null }; const ref = composeRefs(object);
    const release = ref({}); expect(typeof release).toBe('function');
    release(); release(); expect(object.current).toBeNull();
  });
  test('all registered refs release when an earlier release throws, preserving its error', () => {
    const closed = []; const error = new Error('close');
    const ref = composeRefs(
      () => () => { closed.push('first'); throw error; },
      () => () => { closed.push('second'); },
    );
    ref({}); expect(() => ref(null)).toThrow(error);
    expect(closed.sort()).toEqual(['first', 'second']); expect(() => ref(null)).not.toThrow();
  });
  test('an attachment failure rolls back earlier assignments and preserves the original error', () => {
    const object = { current: null }; const error = new Error('attach');
    const ref = composeRefs(object, () => { throw error; });
    expect(() => ref({})).toThrow(error); expect(object.current).toBeNull();
  });
  test('rollback cleanup errors do not mask attachment errors', () => {
    const attach = new Error('attach'); const cleanupError = new Error('cleanup');
    const ref = composeRefs(() => () => { throw cleanupError; }, () => { throw attach; });
    expect(() => ref({})).toThrow(attach);
  });
  test('preserves a thrown undefined cleanup value', () => {
    let closed = false;
    const ref = composeRefs(() => () => { throw undefined; }, () => () => { closed = true; });
    ref({}); let caught = false;
    try { ref(null); } catch (e) { caught = true; expect(e).toBeUndefined(); }
    expect(caught).toBe(true); expect(closed).toBe(true);
  });
  test.each([0, false, 'legacy', {}, { other: null }])('rejects invalid ref configuration %p', ref => {
    expect(() => composeRefs(ref)).toThrow(TypeError);
  });
  test('empty composition and detach-before-attach are harmless', () => {
    const ref = composeRefs(); expect(ref(null)).toBeUndefined();
    const release = ref({}); if (release) release(); ref(null);
  });
  test('object ref setter failures propagate', () => {
    const error = new Error('setter');
    const ref = composeRefs({ get current() { return null; }, set current(_) { throw error; } });
    expect(() => ref({})).toThrow(error);
  });
});

describe('useComposedRefs', () => {
  test('retains identity for unchanged refs and releases old refs on replacement', () => {
    const first = { current: null }; const second = { current: null }; const identities = [];
    function View({ external, label }) {
      const internal = React.useRef(null);
      const ref = useComposedRefs(internal, external);
      identities.push(ref);
      return <input aria-label={label} ref={ref} />;
    }
    const view = render(<View external={first} label="one" />);
    const node = first.current;
    view.rerender(<View external={first} label="two" />);
    expect(identities[1]).toBe(identities[0]); expect(first.current).toBe(node);
    view.rerender(<View external={second} label="three" />);
    expect(identities[2]).not.toBe(identities[1]);
    expect(first.current).toBeNull(); expect(second.current).toBe(node);
    view.unmount(); expect(second.current).toBeNull();
  });
  test('works through StrictMode attach/cleanup and final unmount', () => {
    let active = 0;
    const external = () => { active++; return () => { active--; }; };
    function View() { return <input ref={useComposedRefs(external)} />; }
    const view = render(<React.StrictMode><View /></React.StrictMode>);
    expect(active).toBe(1); view.unmount(); expect(active).toBe(0);
  });
});

describe('composeEventHandlers', () => {
  test('consumer runs first and may cancel internal behavior', () => {
    const calls = [];
    render(<button onClick={composeEventHandlers(e => { calls.push('user'); e.preventDefault(); }, () => calls.push('internal'))}>Run</button>);
    fireEvent.click(screen.getByRole('button')); expect(calls).toEqual(['user']);
  });
  test('runs internal handler with the same event and rest arguments', () => {
    const calls = []; const event = { defaultPrevented: false }; const context = {};
    const handler = composeEventHandlers(function (...args) { calls.push([this, ...args]); }, function (...args) { calls.push([this, ...args]); });
    expect(handler.call(context, event, 'extra')).toBeUndefined();
    expect(calls).toEqual([[context, event, 'extra'], [context, event, 'extra']]);
  });
  test('explicit bypass runs despite defaultPrevented; return false alone does not cancel', () => {
    let runs = 0;
    composeEventHandlers(() => false, () => runs++)({ defaultPrevented: false });
    composeEventHandlers(null, () => runs++, { checkDefaultPrevented: false })({ defaultPrevented: true });
    expect(runs).toBe(2);
  });
  test('does not await promises and does not interpret resolved values', async () => {
    const calls = [];
    const run = composeEventHandlers(async () => { calls.push('start'); await 0; calls.push('later'); }, () => calls.push('internal'));
    run({ defaultPrevented: false }); expect(calls).toEqual(['start', 'internal']);
    await Promise.resolve(); expect(calls).toEqual(['start', 'internal', 'later']);
  });
  test('missing handlers are allowed, already prevented events skip internal', () => {
    expect(() => composeEventHandlers()({ defaultPrevented: false })).not.toThrow();
    let ran = false; composeEventHandlers(undefined, () => { ran = true; })({ defaultPrevented: true });
    expect(ran).toBe(false);
  });
  test('consumer exceptions propagate and prevent internal execution', () => {
    const error = new Error('user'); let ran = false;
    expect(() => composeEventHandlers(() => { throw error; }, () => { ran = true; })({})).toThrow(error);
    expect(ran).toBe(false);
  });
  test('internal exceptions propagate', () => {
    const error = new Error('internal');
    expect(() => composeEventHandlers(null, () => { throw error; })({})).toThrow(error);
  });
  test.each([[false, null], [null, {}], ['handler', undefined]])('rejects invalid handlers %p/%p', (first, second) => {
    expect(() => composeEventHandlers(first, second)).toThrow(TypeError);
  });
});

describe.each([['findElement', () => findElement], ['findElements', () => findElements]])('%s', (_, getSearch) => {
  test('visits element-like nodes in depth-first order, skips primitives and preserves identities', () => {
    const a = <span key="raw:a" />; const b = { props: { id: 'b' }, type: 'fake' };
    const seen = [];
    const result = getSearch()([null, 'text', false, [[a]], new Set([b])], (element, index) => { seen.push([element, index]); return element === b; });
    expect(seen).toEqual([[a, 0], [b, 1]]);
    expect(Array.isArray(result) ? result : [result]).toEqual([b]); expect(a.key).toBe('raw:a');
  });
  test('deep is opt-in, components are not executed, portals are not entered', () => {
    const leaf = <span />; let called = false;
    function Hidden() { called = true; return leaf; }
    const parent = <section>{leaf}</section>;
    const search = getSearch();
    expect([undefined, 0]).toContain(search([parent, <Hidden />, createPortal(leaf, document.createElement('div'))], e => e === leaf)?.length);
    const result = search(parent, e => e === leaf, { deep: true });
    expect(Array.isArray(result) ? result : [result]).toEqual([leaf]); expect(called).toBe(false);
    const notDeep = search(parent, e => e === leaf, { deep: 1 });
    expect(Array.isArray(notDeep) ? notDeep : []).toEqual([]);
  });
  test('empty input never invokes the predicate; invalid predicates fail immediately', () => {
    let calls = 0;
    const result = getSearch()(null, () => { calls++; return true; });
    expect(calls).toBe(0); expect(Array.isArray(result) ? result : []).toEqual([]);
    for (const invalid of [undefined, null, false, {}]) expect(() => getSearch()([], invalid)).toThrow(TypeError);
  });
  test('predicate errors close generators and preserve the original thrown value', () => {
    const closed = []; const error = new Error('predicate');
    function* inner() { try { yield <span />; } finally { closed.push('inner'); throw new Error('close'); } }
    function* outer() { try { yield inner(); } finally { closed.push('outer'); } }
    expect(() => getSearch()(outer(), () => { throw error; })).toThrow(error);
    expect(closed).toEqual(['inner', 'outer']);
  });
});
test('findElement stops after first match and closes unfinished iterators', () => {
  const element = <span />; const seen = [];
  function* input() { try { yield element; seen.push('too far'); yield <b />; } finally { seen.push('closed'); } }
  expect(findElement(input(), () => true)).toBe(element); expect(seen).toEqual(['closed']);
});
test('findElements preserves duplicate occurrences', () => {
  const element = <span />; expect(findElements([element, [element]], () => true)).toEqual([element, element]);
});

test('useComposedRefs rejects changed arity instead of keeping stale destinations', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const ref = { current: null };
  function View({ extra }) { return <input ref={useComposedRefs(...(extra ? [ref, null] : [ref]))} />; }
  const view = render(<View extra={false} />);
  expect(() => view.rerender(<View extra />)).toThrow(/fixed number/);
  expect(ref.current).toBeNull();
});
test('composeEventHandlers rejects a non-boolean cancellation policy', () => {
  expect(() => composeEventHandlers(null, null, { checkDefaultPrevented: 'no' })).toThrow(TypeError);
});
test('composeRefs reports the first of multiple cleanup errors after all attempts', () => {
  const first = new Error('first'); const second = new Error('second'); const called = [];
  const ref = composeRefs(() => () => { called.push(1); throw first; }, () => () => { called.push(2); throw second; });
  ref({}); expect(() => ref(null)).toThrow(first); expect(called).toEqual([1, 2]);
});
test('composeRefs supports a null slot changing to a ref with stable hook arity', () => {
  const object = { current: null }; let before;
  function View({ enabled }) {
    const ref = useComposedRefs(enabled ? object : null);
    if (!enabled) before = ref;
    return <input ref={ref} />;
  }
  const view = render(<View enabled={false} />); const node = screen.getByRole('textbox');
  view.rerender(<View enabled />); expect(object.current).toBe(node); expect(typeof before).toBe('function');
});
