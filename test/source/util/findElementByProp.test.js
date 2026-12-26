import findElementByProp from '../../../src/util/findElementByProp';
import asArray from '../../../src/util/asArray'; // mock or stub if needed

describe('findElementByProp', () => {
  const el1 = { key: 'a', ref: 'r1', props: { id: 1, name: 'Alice' } };
  const el2 = { key: 'b', ref: 'r2', props: { id: 2, name: 'Bob' } };
  const el3 = { key: 'c', props: { id: 3 } };

  // Match by prop name and value
  test('finds element by props value', () => {
    const result = findElementByProp([el1, el2, el3], 'name', 'Bob');
    expect(result).toBe(el2);
  });

  // Match by prop name only (exists)
  test('finds element by prop name only', () => {
    const result = findElementByProp([el1, el2, el3], 'name');
    expect(result).toBe(el1);
  });

  // Match by key value
  test('finds element by key', () => {
    const result = findElementByProp([el1, el2, el3], 'key', 'b');
    expect(result).toBe(el2);
  });

  // Match by key presence
  test('finds element by key existence only', () => {
    const result = findElementByProp([el1, el2, el3], 'key');
    expect(result).toBe(el1);
  });

  // Match by ref value
  test('finds element by ref', () => {
    const result = findElementByProp([el1, el2], 'ref', 'r1');
    expect(result).toBe(el1);
  });

  // Match by ref presence only
  test('finds element by ref existence', () => {
    const result = findElementByProp([el1, el2], 'ref');
    expect(result).toBe(el1);
  });

  // No match found
  test('returns undefined when no element matches prop and value', () => {
    const result = findElementByProp([el1, el2, el3], 'name', 'Charlie');
    expect(result).toBeUndefined();
  });

  // Non-array input
  test('works when a single element is passed instead of an array', () => {
    const result = findElementByProp(el1, 'name', 'Alice');
    expect(result).toBe(el1);
  });

  // Nullish input
  test('returns undefined when elements is null', () => {
    expect(findElementByProp(null, 'name')).toBeUndefined();
  });

  test('returns undefined when elements is undefined', () => {
    expect(findElementByProp(undefined, 'name')).toBeUndefined();
  });

  // Missing prop entirely
  test('returns undefined if prop does not exist at all', () => {
    const el = { props: { title: 'Missing' } };
    expect(findElementByProp([el], 'name')).toBeUndefined();
  });

  // Deep option tests for findElementByProp

  test('finds nested element by prop value when deep is true', () => {
    const elNested = { props: { id: 99, name: 'Deep' } };
    const elLevel2 = { props: { children: [elNested] } };
    const elLevel1 = { props: { children: [elLevel2] } };
    const root = { props: { children: [elLevel1] } };

    const result = findElementByProp(root, 'name', 'Deep', { deep: true });
    expect(result).toBe(elNested);
  });

  test('finds first matching element deeply (depth-first)', () => {
    const elNestedA = { props: { id: 10, name: 'A' } };
    const elNestedB = { props: { id: 20, name: 'B' } };
    const elLevel2 = { props: { children: [elNestedA, elNestedB] } };
    const root = { props: { children: [elLevel2] } };

    // Should return elNestedA (first match)
    const result = findElementByProp(root, 'name', 'A', { deep: true });
    expect(result).toBe(elNestedA);
  });

  test('returns undefined if no matching nested element found (deep)', () => {
    const elNested = { props: { id: 99, name: 'Deep' } };
    const elLevel2 = { props: { children: [elNested] } };
    const elLevel1 = { props: { children: [elLevel2] } };
    const root = { props: { children: [elLevel1] } };

    const result = findElementByProp(root, 'name', 'NotFound', { deep: true });
    expect(result).toBeUndefined();
  });

  test('deep option also works for arrays at root', () => {
    const elA = { props: { id: 1, name: 'Root' } };
    const elB = { props: { children: [{ props: { id: 2, name: 'Nested' } }] } };
    const result = findElementByProp([elA, elB], 'name', 'Nested', { deep: true });
    expect(result).toEqual(elB.props.children[0]);
  });

  test('deep does not affect flat array (still matches top-level)', () => {
    const elA = { props: { id: 1, name: 'Flat' } };
    const elB = { props: { id: 2, name: 'AlsoFlat' } };
    const result = findElementByProp([elA, elB], 'name', 'AlsoFlat', { deep: true });
    expect(result).toBe(elB);
  });

  test('does not recurse when deep is not set', () => {
    const elNested = { props: { id: 99, name: 'Deep' } };
    const elLevel2 = { props: { children: [elNested] } };
    const root = { props: { children: [elLevel2] } };

    // Should NOT find elNested if deep is not set
    expect(findElementByProp(root, 'name', 'Deep')).toBeUndefined();
  });
});
