import findElementsByType from '../../../src/util/findElementsByType';

describe('findElementsByType', () => {
  const Button = () => {};
  const Input = () => {};
  const el1 = { type: Button, props: { label: 'Save' } };
  const el2 = { type: Input, props: { placeholder: 'Enter name' } };
  const el3 = { type: Button, props: { label: 'Cancel' } };
  const elInvalid = { props: { label: 'Missing type' } };

  // Match
  test('returns elements that match the specified type', () => {
    const result = findElementsByType([el1, el2, el3], Button);
    expect(result).toEqual([el1, el3]);
  });

  // No match
  test('returns empty array if no elements match the type', () => {
    const result = findElementsByType([el1, el2], function Unknown() {});
    expect(result).toEqual([]);
  });

  // Single element input
  test('works when a single element is passed instead of an array', () => {
    const result = findElementsByType(el2, Input);
    expect(result).toEqual([el2]);
  });

  // Null elements
  test('returns empty array for null input', () => {
    expect(findElementsByType(null, Button)).toEqual([]);
  });

  test('returns empty array for undefined input', () => {
    expect(findElementsByType(undefined, Button)).toEqual([]);
  });

  // Element with no type
  test('ignores elements missing the "type" property', () => {
    const result = findElementsByType([elInvalid, el1], Button);
    expect(result).toEqual([el1]);
  });

  // Element with null type
  test('ignores elements with null "type"', () => {
    const el = { type: null, props: { x: 1 } };
    const result = findElementsByType([el, el1], Button);
    expect(result).toEqual([el1]);
  });

  // Type is a string (e.g., 'div')
  test('matches string type like "div"', () => {
    const elDiv = { type: 'div', props: { children: [] } };
    const result = findElementsByType([elDiv, el1], 'div');
    expect(result).toEqual([elDiv]);
  });

  // Deep search (recursive)
  test('finds elements by type recursively when deep is true', () => {
    const Button = () => {};
    const Input = () => {};
    const deepButton = { type: Button, props: { label: 'Nested' } };
    const inner = { type: 'div', props: { children: [deepButton] } };
    const wrapper = { type: 'section', props: { children: [inner] } };
    const root = { type: 'root', props: { children: [wrapper] } };

    const result = findElementsByType(root, Button, { deep: true });
    expect(result).toEqual([deepButton]);
  });

  test('finds multiple elements by type recursively when deep is true', () => {
    const Button = () => {};
    const btnA = { type: Button, props: { label: 'A' } };
    const btnB = { type: Button, props: { label: 'B' } };
    const inner = { type: 'div', props: { children: [btnA] } };
    const wrapper = { type: 'section', props: { children: [inner, btnB] } };
    const root = { type: 'root', props: { children: [wrapper] } };

    const result = findElementsByType(root, Button, { deep: true });
    expect(result).toEqual([btnA, btnB]);
  });

  test('does not search children when deep is false (default)', () => {
    const Button = () => {};
    const btnA = { type: Button, props: { label: 'A' } };
    const btnB = { type: Button, props: { label: 'B' } };
    const inner = { type: 'div', props: { children: [btnA] } };
    const wrapper = { type: 'section', props: { children: [inner, btnB] } };
    const root = { type: 'root', props: { children: [wrapper] } };

    // Should not find btnA (nested), only btnB (direct child of wrapper)
    const result = findElementsByType(root, Button);
    expect(result).toEqual([]);
  });

  test('deep works for arrays of elements at root', () => {
    const Button = () => {};
    const btn1 = { type: Button, props: { label: 'Top' } };
    const nestedBtn = { type: Button, props: { label: 'Nested' } };
    const div = { type: 'div', props: { children: [nestedBtn] } };
    const result = findElementsByType([btn1, div], Button, { deep: true });
    expect(result).toEqual([btn1, nestedBtn]);
  });
});
