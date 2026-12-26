import React from 'react';
import { findElement, findElements, findElementByProp, findElementsByProps, findElementsByType } from 'go-react';
const searches = [
  ['findElement', children => findElement(children, e => e.props.id === 'target')],
  ['findElements', children => findElements(children, e => e.props.id === 'target')],
  ['findElementByProp', children => findElementByProp(children, 'id', 'target')],
  ['findElementsByProps', children => findElementsByProps(children, { id: 'target' })],
  ['findElementsByType', children => findElementsByType(children, 'span')]
];
const asArray = value => value === undefined ? [] : Array.isArray(value) ? value : [value];

describe.each(searches)('%s iterator protocol', (_, search) => {
  test('captures next once, like native iteration, even if the getter has later results', () => {
    const target = <span id="target" />;
    function input() {
      let reads = 0; let step = 0;
      const iterator = {
        get next() {
          reads++;
          // A standards-compliant consumer captures the first method once.
          if (reads > 1) return () => ({ done: true });
          return function next() {
            if (step++ === 0) return { done: false, value: <i id="skip" /> };
            if (step === 2) return { done: false, value: target };
            return { done: true };
          };
        },
        return() { return { done: true }; }
      };
      return { [Symbol.iterator]() { return iterator; } };
    }
    expect(Array.from(input()).length).toBe(2);
    expect(asArray(search(input()))).toEqual([target]);
  });

  test('captures the iterator factory getter once, like native iteration', () => {
    const target = <span id="target" />;
    function input() {
      let reads = 0;
      return {
        get [Symbol.iterator]() {
          reads++;
          const value = reads === 1 ? target : <i id="wrong" />;
          return function* () { yield value; };
        }
      };
    }
    expect(Array.from(input())).toEqual([target]);
    expect(asArray(search(input()))).toEqual([target]);
  });

  test('HARDENING: rejects a primitive iterator result instead of silently consuming it', () => {
    const children = {
      [Symbol.iterator]() {
        let done = false;
        return { next() { if (done) return { done: true }; done = true; return 1; } };
      }
    };
    expect(() => Array.from(children)).toThrow(TypeError);
    expect(() => search(children)).toThrow(TypeError);
  });
});
