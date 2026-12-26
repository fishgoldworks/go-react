import React from 'react';
import { getElementPropValue, findElementByProp, findElementsByProps, FilteredChildren } from 'go-react';

test.each(['props', 'element'])(
  'a %s ref getter keeps its receiver without reading function-owned call metadata',
  (location) => {
    const token = {},
      receivers = [];
    function getter() {
      receivers.push(this);
      return token;
    }
    Object.defineProperty(getter, 'call', {
      get() {
        throw new Error('getter metadata');
      }
    });
    const element = { ...React.createElement('input'), props: {} };
    const receiver = location === 'props' ? element.props : element;
    Object.defineProperty(receiver, 'ref', { get: getter });
    expect(getElementPropValue(element, 'ref')).toBe(token);
    expect(findElementByProp(element, 'ref', token)).toBe(element);
    expect(findElementsByProps(element, { ref: token })).toEqual([element]);
    expect(FilteredChildren({ children: [element], filterByProps: { ref: token } })).toEqual([element]);
    expect(receivers).toEqual([receiver, receiver, receiver, receiver]);
  }
);

test('ref lookup reads props once and uses the same object as the getter receiver', () => {
  const props = { get ref() { return this; } };
  const readProps = jest.fn().mockReturnValueOnce(props).mockReturnValue({});
  const element = { ...React.createElement('input'), get props() { return readProps(); } };
  expect(getElementPropValue(element, 'ref')).toBe(props);
  expect(readProps).toHaveBeenCalledTimes(1);
});
