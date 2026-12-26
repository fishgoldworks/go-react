import React from 'react';
import getElementPropValues from '../../../src/util/getElementPropValues';

describe('getElementPropValues', () => {
  const Component = () => null;

  // React elements with props
  const el1 = <Component key="a" ref={React.createRef()} name="Alice" />;
  const el2 = <Component key="b" ref={React.createRef()} name="Bob" />;
  const el3 = <Component key="c" name="Charlie" />;

  // 1. Normal props
  test('returns values of a regular prop from valid React elements', () => {
    const result = getElementPropValues([el1, el2, el3], 'name');
    expect(result).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  test('returns undefined for elements missing the regular prop', () => {
    const elA = <Component />;
    const elB = <Component name="X" />;
    const result = getElementPropValues([elA, elB], 'name');
    expect(result).toEqual([undefined, 'X']);
  });

  // 2. Special prop: key
  test('returns values of "key" prop from valid React elements', () => {
    const result = getElementPropValues([el1, el2, el3], 'key');
    expect(result).toEqual(['a', 'b', 'c']);
  });

  // 3. Special prop: ref
  test('returns values of "ref" prop from valid React elements', () => {
    const result = getElementPropValues([el1, el2], 'ref');
    expect(result.length).toBe(2);
    expect(result[0]).toHaveProperty('current');
    expect(result[1]).toHaveProperty('current');
  });

  // 4. Handles single element input
  test('works when a single React element is passed instead of an array', () => {
    const result = getElementPropValues(el1, 'name');
    expect(result).toEqual(['Alice']);
  });

  // 5. Filters out non-React elements
  test('ignores non-React elements', () => {
    const notAReactElement = { type: 'div', props: { name: 'Fake' } };
    const result = getElementPropValues([el1, notAReactElement], 'name');
    expect(result).toEqual(['Alice']);
  });

  // 6. Nullish inputs
  test('returns empty array for null input', () => {
    expect(getElementPropValues(null, 'name')).toEqual([]);
  });

  test('returns empty array for undefined input', () => {
    expect(getElementPropValues(undefined, 'name')).toEqual([]);
  });

  // 7. Mixed valid/invalid + missing prop
  test('returns correct values even with missing or undefined props', () => {
    const elA = <Component name="Anna" />;
    const elB = <Component />;
    const elC = 'not an element';
    const result = getElementPropValues([elA, elB, elC], 'name');
    expect(result).toEqual(['Anna', undefined]);
  });
});
