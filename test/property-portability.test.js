// Own-property lookup must not need Object.hasOwn or trust instance methods.
import React from 'react';
import { findElementByProp } from 'go-react';

function withoutHasOwn(action) {
  const descriptor = Object.getOwnPropertyDescriptor(Object, 'hasOwn');
  try {
    Object.defineProperty(Object, 'hasOwn', { value: undefined, configurable: true, writable: true });
    return action();
  } finally {
    if (descriptor) Object.defineProperty(Object, 'hasOwn', descriptor);
    else delete Object.hasOwn;
  }
}

test('key and property searches work without Object.hasOwn', () => {
  const element = <span key="raw" id="id" />;
  const result = withoutHasOwn(() => [
    findElementByProp(element, 'key', 'raw'),
    findElementByProp(element, 'key'),
    findElementByProp(element, 'id')
  ]);
  expect(result).toEqual([element, element, element]);
});

test('ref presence is safe on modern React elements without Object.hasOwn', () => {
  const ref = React.createRef();
  const element = <input ref={ref} />;
  expect(withoutHasOwn(() => [findElementByProp(element, 'ref'), findElementByProp(element, 'ref', ref)]))
    .toEqual([element, element]);
});

test('null-prototype props and shadowed hasOwnProperty are supported', () => {
  const props = Object.assign(Object.create(null), { value: undefined, hasOwnProperty: null });
  const element = Object.assign(Object.create(null), { props });
  expect(withoutHasOwn(() => findElementByProp(element, 'value'))).toBe(element);
  expect(withoutHasOwn(() => findElementByProp(element, 'absent'))).toBeUndefined();
});

test('presence searches ignore inherited values without Object.hasOwn', () => {
  const element = { props: Object.create({ inherited: true }) };
  expect(withoutHasOwn(() => findElementByProp(element, 'inherited'))).toBeUndefined();
  expect(withoutHasOwn(() => findElementByProp(element, 'inherited', true))).toBe(element);
});

test('symbol-named and non-enumerable own props remain searchable', () => {
  const symbol = Symbol('field');
  const props = { [symbol]: true };
  Object.defineProperty(props, 'hidden', { value: undefined });
  const element = { props };
  expect(withoutHasOwn(() => findElementByProp(element, symbol))).toBe(element);
  expect(withoutHasOwn(() => findElementByProp(element, 'hidden'))).toBe(element);
});

test('presence searches can find special props held on the props object', () => {
  const element = { props: { key: 'k', ref: null } };
  expect(withoutHasOwn(() => [findElementByProp(element, 'key'), findElementByProp(element, 'ref')]))
    .toEqual([element, element]);
});
