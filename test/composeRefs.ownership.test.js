import { composeRefs } from 'go-react';

const detach = (ref, cleanup) => (typeof cleanup === 'function' ? cleanup() : ref(null));

test('a newer attachment during a callback wins and the late older disposer is released', () => {
  const first = { name: 'first' },
    second = { name: 'second' };
  const object = { current: null },
    attached = [],
    released = [];
  let ref;
  ref = composeRefs((node) => {
    attached.push(node);
    if (node === first) ref(second);
    return () => released.push(node);
  }, object);
  ref(first);
  expect(object.current).toBe(second);
  expect(attached).toEqual([first, second]);
  expect(released).toEqual([first]);
  ref(null);
  expect(object.current).toBeNull();
  expect(released).toEqual([first, second]);
});

test('a late null-detach callback cannot clear its newer attachment', () => {
  const first = {},
    second = {};
  const values = [];
  let current, ref;
  ref = composeRefs((node) => {
    values.push(node);
    current = node;
    if (node === first) ref(second);
  });
  ref(first);
  expect(current).toBe(second);
  expect(values).toEqual([first, second]);
  ref(null);
  expect(values).toEqual([first, second, null]);
});

test.each(['explicit-detach', 'returned-cleanup', 'replacement'])(
  '%s preserves an attachment created by cleanup',
  (mode) => {
    const first = {},
      second = {},
      displaced = {};
    const object = { current: null },
      attached = [],
      released = [];
    let ref;
    ref = composeRefs((node) => {
      attached.push(node);
      return () => {
        released.push(node);
        if (node === first) ref(second);
      };
    }, object);
    const old = ref(first);
    if (mode === 'replacement') ref(displaced);
    else if (mode === 'returned-cleanup') detach(ref, old);
    else ref(null);
    expect(object.current).toBe(second);
    expect(attached).toEqual([first, second]);
    expect(released).toEqual([first]);
    ref(null);
    expect(released).toEqual([first, second]);
  }
);

test('object ownership uses generations when the same node is attached again', () => {
  const node = {},
    object = { current: null };
  let reentered = false,
    ref;
  ref = composeRefs(
    () => () => {
      if (!reentered) {
        reentered = true;
        ref(node);
      }
    },
    object
  );
  const old = ref(node);
  detach(ref, old);
  expect(object.current).toBe(node);
  if (typeof old === 'function') old();
  expect(object.current).toBe(node);
  ref(null);
  expect(object.current).toBeNull();
});

test('detach during attachment releases the late disposer and skips untouched slots', () => {
  const released = [],
    node = {},
    untouched = { current: 'unchanged' };
  let ref;
  ref = composeRefs((value) => {
    ref(null);
    return () => released.push(value);
  }, untouched);
  ref(node);
  expect(released).toEqual([node]);
  expect(untouched.current).toBe('unchanged');
  ref(null);
  expect(released).toEqual([node]);
});

test('detach during a callback without a disposer still receives one late null notification', () => {
  const node = {},
    values = [];
  let ref;
  ref = composeRefs((value) => {
    values.push(value);
    if (value === node) ref(null);
  });
  ref(node);
  expect(values).toEqual([node, null]);
});

test('an object setter can replace its in-progress attachment without stale clearing', () => {
  const first = {},
    second = {};
  let current, ref;
  const object = {
    get current() {
      return current;
    },
    set current(value) {
      current = value;
      if (value === first) ref(second);
    }
  };
  ref = composeRefs(object);
  ref(first);
  expect(object.current).toBe(second);
  ref(null);
  expect(object.current).toBeNull();
});

test('a late disposer failure is reported while the newer owner stays attached', () => {
  const first = {},
    second = {},
    failure = new Error('late cleanup');
  const object = { current: null },
    released = [];
  let ref;
  ref = composeRefs((node) => {
    if (node === first) ref(second);
    return () => {
      released.push(node);
      if (node === first) throw failure;
    };
  }, object);
  expect(() => ref(first)).toThrow(failure);
  expect(object.current).toBe(second);
  ref(null);
  expect(released).toEqual([first, second]);
});

test('an outer callback failure does not roll back a newer successful attachment', () => {
  const first = {},
    second = {},
    failure = new Error('attachment');
  const object = { current: null },
    released = [];
  let ref;
  ref = composeRefs((node) => {
    if (node === first) {
      ref(second);
      throw failure;
    }
    return () => released.push(node);
  }, object);
  expect(() => ref(first)).toThrow(failure);
  expect(object.current).toBe(second);
  ref(null);
  expect(released).toEqual([second]);
});

test('cleanup reentry retains the first error after attempting the remaining old disposers', () => {
  const first = {},
    second = {},
    primary = new Error('primary'),
    later = new Error('later');
  const released = [],
    object = { current: null };
  let ref;
  ref = composeRefs(
    (node) => () => {
      released.push(['first-slot', node]);
      if (node === first) {
        ref(second);
        throw primary;
      }
    },
    object,
    (node) => () => {
      released.push(['last-slot', node]);
      if (node === first) throw later;
    }
  );
  ref(first);
  expect(() => ref(null)).toThrow(primary);
  expect(object.current).toBe(second);
  expect(released).toEqual([
    ['first-slot', first],
    ['last-slot', first]
  ]);
  ref(null);
  expect(released).toEqual([
    ['first-slot', first],
    ['last-slot', first],
    ['first-slot', second],
    ['last-slot', second]
  ]);
});

test('duplicate destination slots retain input-order attachment and detachment', () => {
  const writes = [],
    calls = [],
    node = {};
  const object = {
    set current(value) {
      writes.push(value);
    }
  };
  const callback = (value) => {
    calls.push(value);
  };
  const ref = composeRefs(object, callback, object, callback, null);
  ref(node);
  ref(null);
  expect(writes).toEqual([node, node, null, null]);
  expect(calls).toEqual([node, node, null, null]);
});
