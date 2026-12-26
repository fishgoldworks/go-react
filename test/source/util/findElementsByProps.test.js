import findElementsByProps from '../../../src/util/findElementsByProps';

describe('findElementsByProps', () => {
  const el1 = { props: { id: 1, name: 'Alice', tags: ['a', 'b'] } };
  const el2 = { props: { id: 2, name: 'Bob', tags: ['a', 'b'] } };
  const el3 = { props: { id: 1, name: 'Alice', tags: ['b', 'a'] } }; // different order
  const el4 = { props: { id: 3, name: 'Charlie' } };
  const el5 = { props: { id: 1, name: 'Alice', tags: ['a', 'b'] } };

  // Match multiple elements
  test('returns elements matching all props exactly', () => {
    const result = findElementsByProps([el1, el2, el3, el4, el5], {
      id: 1,
      name: 'Alice',
      tags: ['a', 'b']
    });
    expect(result).toEqual([el1, el5]);
  });

  // No match
  test('returns empty array when no elements match', () => {
    const result = findElementsByProps([el1, el2, el3], {
      id: 999
    });
    expect(result).toEqual([]);
  });

  // Match based on single prop
  test('returns elements matching one prop', () => {
    const result = findElementsByProps([el1, el2, el3], { id: 1 });
    expect(result).toEqual([el1, el3]);
  });

  // Works with single element (not array)
  test('wraps non-array input with asArray', () => {
    const result = findElementsByProps(el2, { name: 'Bob' });
    expect(result).toEqual([el2]);
  });

  // Empty elements input
  test('returns empty array for null elements', () => {
    expect(findElementsByProps(null, { name: 'Alice' })).toEqual([]);
  });

  test('returns empty array for undefined elements', () => {
    expect(findElementsByProps(undefined, { name: 'Alice' })).toEqual([]);
  });

  test('returns empty array for null props', () => {
    expect(findElementsByProps([el1, el2], null)).toEqual([]);
  });

  // Handles elements missing props
  test('ignores elements without props field', () => {
    const el = { noProps: true };
    const result = findElementsByProps([el], { id: 1 });
    expect(result).toEqual([]);
  });

  // Matches object with nested prop
  test('matches nested object structure', () => {
    const elA = { props: { config: { enabled: true } } };
    const elB = { props: { config: { enabled: false } } };
    const result = findElementsByProps([elA, elB], { config: { enabled: true } });
    expect(result).toEqual([elA]);
  });

  test('deep: finds element nested inside children array', () => {
    const deepChild = { props: { id: 1, name: 'Nested' } };
    const parent = { props: { id: 2, children: [deepChild] } };
    const result = findElementsByProps([parent], { id: 1, name: 'Nested' }, { deep: true });
    expect(result).toEqual([deepChild]);
  });

  test('deep: finds element nested as single child (not array)', () => {
    const deepChild = { props: { id: 2, name: 'SingleChild' } };
    const parent = { props: { id: 1, children: deepChild } };
    const result = findElementsByProps([parent], { id: 2, name: 'SingleChild' }, { deep: true });
    expect(result).toEqual([deepChild]);
  });

  test('deep: finds multiple elements at various levels', () => {
    const deep1 = { props: { id: 3, foo: true } };
    const deep2 = { props: { id: 3, foo: true } };
    const parent = { props: { id: 2, children: [deep1, { props: { bar: true, children: deep2 } }] } };
    const result = findElementsByProps([parent], { id: 3, foo: true }, { deep: true });
    expect(result).toEqual([deep1, deep2]);
  });

  test('deep: works with shallow match and nested match', () => {
    const deepChild = { props: { id: 4 } };
    const shallow = { props: { id: 4 } };
    const parent = { props: { children: [deepChild] } };
    const result = findElementsByProps([shallow, parent], { id: 4 }, { deep: true });
    expect(result).toEqual([shallow, deepChild]);
  });

  test('deep: returns empty array if no nested match', () => {
    const parent = { props: { id: 2, children: [{ props: { id: 99 } }] } };
    const result = findElementsByProps([parent], { id: 123 }, { deep: true });
    expect(result).toEqual([]);
  });

  test('deep: ignores children if children prop is not present', () => {
    const el = { props: { id: 1 } };
    expect(findElementsByProps([el], { id: 2 }, { deep: true })).toEqual([]);
  });

  test('deep: matches with complex children trees', () => {
    const grandChild = { props: { name: 'target' } };
    const child = { props: { children: [grandChild] } };
    const root = { props: { children: [child] } };
    const result = findElementsByProps([root], { name: 'target' }, { deep: true });
    expect(result).toEqual([grandChild]);
  });

  test('does not find deep element unless deep: true is passed', () => {
    const deepChild = { props: { id: 5 } };
    const parent = { props: { children: [deepChild] } };
    expect(findElementsByProps([parent], { id: 5 })).toEqual([]);
  });
});
