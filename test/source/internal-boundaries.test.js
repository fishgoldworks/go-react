import React from 'react';
import { cleanup, renderHook } from '@testing-library/react';
import createSourceReader from '../../src/internal/createSourceReader';
import mergeProps, { mergeWithPolicy } from '../../src/internal/mergeProps';
import { getElementSpecialPropValue } from '../../src/util/getElementPropValue';

afterEach(cleanup);

describe('internal boundary contracts', () => {
  test.each([null, undefined, false, 0, 'static', Object.freeze({ value: 'static' })])(
    'an omitted source mode preserves the static value %p',
    (source) => {
      const useSource = createSourceReader(source);
      const { result } = renderHook(useSource);
      expect(result.current).toBe(source);
    }
  );

  test('an omitted source mode reads context and follows provider changes', () => {
    const Context = React.createContext('default');
    const useSource = createSourceReader(Context);
    let value = 'provided';
    function Provider({ children }) {
      return <Context.Provider value={value}>{children}</Context.Provider>;
    }
    const { result, rerender } = renderHook(useSource, { wrapper: Provider });
    expect(result.current).toBe('provided');
    value = null;
    rerender();
    expect(result.current).toBeNull();
    value = 'updated';
    rerender();
    expect(result.current).toBe('updated');
  });

  test.each([null, undefined, false, 0, 'ignored', () => 'ignored'])(
    'dictionary merging ignores non-object caller props %p',
    (props) => {
      const mapped = Object.freeze({ fallback: 'default', forced: 'injected', absent: undefined });
      const policy = Object.freeze({ forced: true });
      const result = mergeWithPolicy(mapped, props, policy);
      expect(result).toEqual({ fallback: 'default', forced: 'injected' });
      expect(result).not.toBe(mapped);
      expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
      result.ref = 'owned result';
      expect(mapped).toEqual({ fallback: 'default', forced: 'injected', absent: undefined });
      expect(policy).toEqual({ forced: true });
    }
  );

  test.each([
    ['ordinary', () => mergeProps()],
    ['empty ordinary', () => mergeProps(Object.freeze({}), Object.freeze({}))],
    ['empty dictionary', () => mergeWithPolicy(Object.freeze({}), Object.freeze({}), Object.freeze({}))]
  ])('%s merging always returns a fresh writable props object', (_name, merge) => {
    const first = merge();
    const second = merge();
    expect(first).toEqual({});
    expect(second).toEqual({});
    expect(first).not.toBe(second);
    first.ref = 'owned ref';
    expect(first.ref).toBe('owned ref');
    expect(second).toEqual({});
  });

  test.each([null, undefined])('special prop reads tolerate a missing element %p', (element) => {
    expect(getElementSpecialPropValue(element, 'key')).toBeUndefined();
    expect(getElementSpecialPropValue(element, 'ref')).toBeUndefined();
  });
});
