import asArray from '../../../src/util/asArray';

describe('asArray', () => {
  // Case: Already an array
  test('returns the same array if input is already an array', () => {
    const arr = [1, 2, 3];
    expect(asArray(arr)).toBe(arr); // same reference
  });

  // Case: Non-null/undefined, non-array values
  test('wraps a string in an array', () => {
    expect(asArray('hello')).toEqual(['hello']);
  });

  test('wraps a number in an array', () => {
    expect(asArray(42)).toEqual([42]);
  });

  test('wraps a boolean in an array', () => {
    expect(asArray(true)).toEqual([true]);
  });

  test('wraps an object in an array', () => {
    const obj = { a: 1 };
    expect(asArray(obj)).toEqual([obj]);
  });

  test('wraps a function in an array', () => {
    const fn = () => {};
    expect(asArray(fn)).toEqual([fn]);
  });

  test('wraps a symbol in an array', () => {
    const sym = Symbol('id');
    expect(asArray(sym)).toEqual([sym]);
  });

  // Case: Null and undefined
  test('returns an empty array for null', () => {
    expect(asArray(null)).toEqual([]);
  });

  test('returns an empty array for undefined', () => {
    expect(asArray(undefined)).toEqual([]);
  });

  // Case: Empty string and false should still be wrapped
  test('wraps empty string in an array', () => {
    expect(asArray('')).toEqual(['']);
  });

  test('wraps false in an array', () => {
    expect(asArray(false)).toEqual([false]);
  });
});
