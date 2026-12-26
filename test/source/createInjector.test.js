import React, { createContext, forwardRef, useRef } from 'react';
import { render, screen } from '@testing-library/react';
import createInjector from '../../src/createInjector';
import '@testing-library/jest-dom';

describe('createInjector', () => {
  const MyComponent = ({ a, b, ref: forwardedRef }) => (
    <div ref={forwardedRef} data-testid="target">
      {a}:{b}
    </div>
  );

  test('injects props from object data source using keys array', () => {
    const inject = createInjector({ dataSource: { a: 1, b: 2 } });
    const Injected = inject(MyComponent, ['a', 'b']);
    render(<Injected />);
    expect(screen.getByTestId('target')).toHaveTextContent('1:2');
  });

  test('uses custom mapper to transform values', () => {
    const inject = createInjector({ dataSource: { a: 5, b: 10 } });
    const Injected = inject(MyComponent, ['a', 'b'], ({ a, b }) => ({ a: a * 2, b: b + 1 }));
    render(<Injected />);
    expect(screen.getByTestId('target')).toHaveTextContent('10:11');
  });

  test('overrides user props when overrideUserProps is true', () => {
    const inject = createInjector({ dataSource: { a: 1 }, overrideUserProps: true });
    const Injected = inject(MyComponent, ['a']);
    render(<Injected a={999} b={2} />);
    expect(screen.getByTestId('target')).toHaveTextContent('1:2');
  });

  test('respects per-key override configuration', () => {
    const inject = createInjector({
      dataSource: { a: 1, b: 2 },
      overrideUserProps: { a: true, b: false }
    });
    const Injected = inject(MyComponent, ['a', 'b']);
    render(<Injected a={999} b={999} />);
    expect(screen.getByTestId('target')).toHaveTextContent('1:999');
  });

  test('injects entire data source when key is a string', () => {
    const inject = createInjector({ dataSource: { a: 5, b: 10 } });
    const Injected = inject(MyComponent, 'data', (data) => ({ a: data.a, b: data.b }));
    render(<Injected />);
    expect(screen.getByTestId('target')).toHaveTextContent('5:10');
  });

  test('injects values from React context', () => {
    const Ctx = createContext({ a: 123, b: 456 });
    const inject = createInjector({ dataSource: Ctx });
    const Injected = inject(MyComponent, ['a', 'b']);
    render(
      <Ctx.Provider value={{ a: 123, b: 456 }}>
        <Injected />
      </Ctx.Provider>
    );
    expect(screen.getByTestId('target')).toHaveTextContent('123:456');
  });

  test('calls setup and cleanup lifecycle hooks', () => {
    const setup = jest.fn();
    const cleanup = jest.fn();
    const inject = createInjector({
      dataSource: { a: 1 },
      setup,
      cleanup
    });

    const Injected = inject(MyComponent, ['a']);
    const { unmount } = render(<Injected />);
    expect(setup).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  test('forwards ref to wrapped component if forwardRef is true', () => {
    const RefComponent = forwardRef((props, ref) => (
      <div ref={ref} data-testid="target">
        {props.a}
      </div>
    ));

    const inject = createInjector({
      dataSource: { a: 'hello' },
      forwardRef: true
    });

    const Injected = inject(RefComponent, ['a']);
    const ref = React.createRef();

    render(<Injected ref={ref} />);
    expect(ref.current).toHaveTextContent('hello');
  });
});
