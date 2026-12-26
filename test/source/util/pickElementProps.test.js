import React from 'react';
import pickElementProps from '../../../src/util/pickElementProps';
import pickValidDomProps from '../../../src/util/pickValidDomProps';

jest.mock('../../../src/util/pickValidDomProps', () => jest.fn());

describe('pickElementProps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns null when props is null', () => {
    const result = pickElementProps(null, 'div');
    expect(result).toBeNull();
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns undefined when props is undefined', () => {
    const result = pickElementProps(undefined, 'div');
    expect(result).toBeUndefined();
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns an empty object when type is React.Fragment', () => {
    const props = {
      id: 'foo',
      'data-test-id': 'bar',
      onClick: jest.fn()
    };

    const result = pickElementProps(props, React.Fragment);

    expect(result).toEqual({});
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('delegates to pickValidDomProps when type is a string tag name', () => {
    const props = {
      id: 'root',
      className: 'container',
      foo: 'bar'
    };

    const filtered = { id: 'root', className: 'container' };
    pickValidDomProps.mockReturnValue(filtered);

    const result = pickElementProps(props, 'div');

    expect(pickValidDomProps).toHaveBeenCalledTimes(1);
    expect(pickValidDomProps).toHaveBeenCalledWith(props, 'div');
    expect(result).toBe(filtered);
  });

  test('returns original props when type is a function component', () => {
    const props = {
      id: 'custom',
      foo: 'bar',
      onClick: jest.fn()
    };

    function MyComponent() {
      return null;
    }

    const result = pickElementProps(props, MyComponent);

    expect(result).toBe(props);
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns original props when type is a class component', () => {
    const props = {
      id: 'class-comp',
      baz: 123
    };

    class MyClassComponent extends React.Component {
      render() {
        return null;
      }
    }

    const result = pickElementProps(props, MyClassComponent);

    expect(result).toBe(props);
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns original props when type is a plain object', () => {
    const props = {
      id: 'object-type',
      value: 'x'
    };

    const type = { something: true };

    const result = pickElementProps(props, type);

    expect(result).toBe(props);
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns original props when type is undefined', () => {
    const props = {
      id: 'no-type',
      value: 1
    };

    const result = pickElementProps(props, undefined);

    expect(result).toBe(props);
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });

  test('returns original props when type is null', () => {
    const props = {
      id: 'null-type',
      value: 1
    };

    const result = pickElementProps(props, null);

    expect(result).toBe(props);
    expect(pickValidDomProps).not.toHaveBeenCalled();
  });
});
