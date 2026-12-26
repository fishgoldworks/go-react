// Public searches must release all active iterators, including exceptional exits.
import React from 'react';
import { findElementByProp, findElementsByProps, findElementsByType } from 'go-react';

const match = <span id="match" />;
function outcome(action) {
  try { return { threw: false, value: action() }; }
  catch (error) { return { threw: true, error }; }
}
function nested(closed, innerFailure, outerFailure) {
  function* inner() {
    try { yield match; yield <span id="unused" />; }
    finally { closed.push('inner'); if (innerFailure) throw innerFailure.value; }
  }
  function* outer() {
    try { yield inner(); }
    finally { closed.push('outer'); if (outerFailure) throw outerFailure.value; }
  }
  return outer();
}

const searches = [
  ['first', value => findElementByProp(value, 'id', 'match')],
  ['all by props', value => findElementsByProps(value, { id: 'match' })],
  ['all by type', value => findElementsByType(value, 'span')]
];

describe('iterator cleanup and error precedence', () => {
  test('a failed inner cleanup does not prevent outer cleanup on a first match', () => {
    const closed = [];
    const failure = new Error('inner close');
    expect(outcome(() => findElementByProp(nested(closed, { value: failure }), 'id', 'match')))
      .toEqual({ threw: true, error: failure });
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('all failing cleanups are attempted; the first cleanup failure wins', () => {
    const closed = [];
    const first = Object.freeze(new Error('first close'));
    const later = new Error('later close');
    const result = outcome(() => findElementByProp(nested(closed, { value: first }, { value: later }), 'id', 'match'));
    expect(result.threw).toBe(true);
    expect(result.error).toBe(first);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test.each([undefined, null, false, 0, 'failure'])('a thrown %p cleanup value is preserved', value => {
    const closed = [];
    const result = outcome(() => findElementByProp(nested(closed, { value }), 'id', 'match'));
    expect(result).toEqual({ threw: true, error: value });
    expect(closed).toEqual(['inner', 'outer']);
  });

  test.each(searches)('%s search keeps the iteration error after attempting every cleanup', (_, search) => {
    const closed = [];
    const primary = Object.freeze(new Error('next failed'));
    const inner = {
      [Symbol.iterator]() { return this; },
      next() { throw primary; },
      return() { closed.push('inner'); throw new Error('close also failed'); }
    };
    function* outer() {
      try { yield inner; }
      finally { closed.push('outer'); throw new Error('outer close failed'); }
    }
    const result = outcome(() => search(outer()));
    expect(result.threw).toBe(true);
    expect(result.error).toBe(primary);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test.each([undefined, null, false, 0, 'next failure'])('a thrown %p iteration value takes precedence', value => {
    const closed = [];
    const child = {
      [Symbol.iterator]() { return this; },
      next() { throw value; },
      return() { closed.push('inner'); throw new Error('cleanup'); }
    };
    function* outer() { try { yield child; } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match'))).toEqual({ threw: true, error: value });
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('a throwing return getter does not prevent outer cleanup', () => {
    const closed = [];
    const failure = new Error('return getter');
    const inner = {
      [Symbol.iterator]() { return this; },
      next() { return { done: false, value: match }; },
      get return() { closed.push('inner'); throw failure; }
    };
    function* outer() { try { yield inner; } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match')).error).toBe(failure);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('a non-callable return reports TypeError after closing remaining iterators', () => {
    const closed = [];
    const inner = {
      [Symbol.iterator]() { return this; },
      next() { return { done: false, value: match }; },
      return: 1
    };
    function* outer() { try { yield inner; } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match')).error).toBeInstanceOf(TypeError);
    expect(closed).toEqual(['outer']);
  });

  test('a matcher error is preserved while generator cleanup still completes', () => {
    const closed = [];
    const primary = new Error('property getter');
    const element = { type: 'span', props: { get id() { throw primary; } } };
    function* inner() { try { yield element; } finally { closed.push('inner'); throw new Error('close'); } }
    function* outer() { try { yield inner(); } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match')).error).toBe(primary);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('a traversal property getter error is preserved after cleanup', () => {
    const closed = [];
    const primary = new Error('props getter');
    function* inner() {
      try { yield { get props() { throw primary; } }; }
      finally { closed.push('inner'); throw new Error('cleanup'); }
    }
    function* outer() { try { yield inner(); } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match')).error).toBe(primary);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test('deep searches close descendant and ancestor generators in reverse order', () => {
    const closed = [];
    const failure = new Error('deep close');
    function* deep() { try { yield match; } finally { closed.push('deep'); throw failure; } }
    const parent = { type: 'div', props: { children: deep() } };
    function* outer() { try { yield parent; } finally { closed.push('outer'); } }
    expect(outcome(() => findElementByProp(outer(), 'id', 'match', { deep: true })).error).toBe(failure);
    expect(closed).toEqual(['deep', 'outer']);
  });

  test('successful early matches close each unfinished iterator exactly once', () => {
    const closed = [];
    expect(findElementByProp(nested(closed), 'id', 'match')).toBe(match);
    expect(closed).toEqual(['inner', 'outer']);
  });

  test.each(searches)('%s search does not close an already exhausted iterator again', (_, search) => {
    let step = 0;
    let closes = 0;
    const value = {
      [Symbol.iterator]() { return this; },
      next() { return step++ === 0 ? { value: <i />, done: false } : { done: true }; },
      return() { closes++; return { done: true }; }
    };
    search(value);
    expect(closes).toBe(0);
  });

  test('ordinary arrays and iterators without return remain valid', () => {
    let step = 0;
    const value = { [Symbol.iterator]() { return this; }, next() { return { value: match, done: step++ > 0 }; } };
    expect(findElementByProp([value], 'id', 'match')).toBe(match);
  });
});
