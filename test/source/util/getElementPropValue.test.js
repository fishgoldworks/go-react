import React from 'react';
import getElementPropValue from '../../../src/util/getElementPropValue';

describe('getElementPropValue', () => {
  const Component = () => null;

  // Regular props
  test('returns the value of a normal prop', () => {
    const el = <Component name="Alice" />;
    expect(getElementPropValue(el, 'name')).toBe('Alice');
  });

  test('returns undefined for missing normal prop', () => {
    const el = <Component />;
    expect(getElementPropValue(el, 'name')).toBeUndefined();
  });

  // Special prop: key
  test('returns the value of "key"', () => {
    const el = <Component key="123" />;
    expect(getElementPropValue(el, 'key')).toBe('123');
  });

  // Special prop: ref
  test('returns the value of "ref"', () => {
    const ref = React.createRef();
    const el = <Component ref={ref} />;
    expect(getElementPropValue(el, 'ref')).toBe(ref);
  });

  // Non-React element (plain object)
  test('returns undefined for non-React object', () => {
    const fakeElement = { props: { name: 'Bob' } };
    expect(getElementPropValue(fakeElement, 'name')).toBeUndefined();
  });

  // Non-object input
  test('returns undefined for primitive input', () => {
    expect(getElementPropValue('string', 'name')).toBeUndefined();
    expect(getElementPropValue(42, 'name')).toBeUndefined();
    expect(getElementPropValue(null, 'name')).toBeUndefined();
    expect(getElementPropValue(undefined, 'name')).toBeUndefined();
  });

  // Returns undefined when props are missing
  test('returns undefined when element has no props', () => {
    const el = React.createElement(Component);
    expect(getElementPropValue(el, 'nonexistent')).toBeUndefined();
  });
});
