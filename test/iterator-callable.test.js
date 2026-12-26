import { findElement, findElements, findElementByProp, findElementsByProps, findElementsByType } from 'go-react';

const searches = [
  ['predicate first', (input) => findElement(input, (child) => child.props.id === 'kept')],
  ['predicate all', (input) => findElements(input, (child) => child.props.id === 'kept')],
  ['prop first', (input) => findElementByProp(input, 'id', 'kept')],
  ['props all', (input) => findElementsByProps(input, { id: 'kept' })],
  ['type all', (input) => findElementsByType(input, 'item')]
];

test.each(searches)('%s traverses a callable iterable without executing it as a component', (_, search) => {
  const leaf = { type: 'item', props: { id: 'kept' } };
  let calls = 0,
    factories = 0,
    closed = 0;
  function input() {
    calls++;
  }
  input[Symbol.iterator] = function* () {
    expect(this).toBe(input);
    factories++;
    try {
      yield leaf;
    } finally {
      closed++;
    }
  };
  const result = search(input);
  expect(Array.isArray(result) ? result : [result]).toEqual([leaf]);
  expect({ calls, factories, closed }).toEqual({ calls: 0, factories: 1, closed: 1 });
});

test('ordinary component functions remain unexecuted and are not structural elements', () => {
  let calls = 0;
  function Component() {
    calls++;
    return { type: 'item', props: {} };
  }
  Component.props = { id: 'kept' };
  expect(findElements(Component, () => true)).toEqual([]);
  expect(calls).toBe(0);
});
