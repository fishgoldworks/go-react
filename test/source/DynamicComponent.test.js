import React from 'react';
import { render, screen, act } from '@testing-library/react';
import DynamicComponent from '../../src/DynamicComponent';
import '@testing-library/jest-dom';

describe('DynamicComponent', () => {
  test('renders content using the render function with initial state', () => {
    const renderFn = (state) => <div data-testid="content">{state.message}</div>;

    render(<DynamicComponent initialState={{ message: 'Hello' }} render={renderFn} />);

    expect(screen.getByTestId('content')).toHaveTextContent('Hello');
  });

  test('calls controller.setComponent on mount', () => {
    const setComponent = jest.fn();

    render(<DynamicComponent initialState={{}} controller={{ setComponent }} render={() => <div />} />);

    expect(setComponent).toHaveBeenCalledTimes(1);
    expect(setComponent).toHaveBeenCalledWith(expect.any(DynamicComponent));
  });

  test('releases a replaced controller before registering the component again', () => {
    const setComponent = jest.fn();
    const renderFn = jest.fn((state) => <div>{state.count}</div>);

    const { rerender } = render(
      <DynamicComponent initialState={{ count: 1 }} controller={{ setComponent }} render={renderFn} />
    );

    // Trigger update by re-rendering with new props
    rerender(<DynamicComponent initialState={{ count: 1 }} controller={{ setComponent }} render={renderFn} />);

    // Each inline object is a different controller: mount, release, replace.
    expect(setComponent).toHaveBeenCalledTimes(3);
    expect(setComponent).toHaveBeenNthCalledWith(1, expect.any(DynamicComponent));
    expect(setComponent).toHaveBeenNthCalledWith(2, null);
    expect(setComponent).toHaveBeenNthCalledWith(3, expect.any(DynamicComponent));
  });

  test('updates state externally and re-renders', () => {
    let instance = null;
    const renderFn = (state) => <div data-testid="count">{state.count}</div>;
    const controller = {
      setComponent: (comp) => {
        instance = comp;
      }
    };

    render(<DynamicComponent initialState={{ count: 0 }} controller={controller} render={renderFn} />);

    expect(screen.getByTestId('count')).toHaveTextContent('0');

    // simulate external state update
    act(() => {
      instance.setState({ count: 5 });
    });

    expect(screen.getByTestId('count')).toHaveTextContent('5');
  });

  test('renders nothing if render function is not provided', () => {
    const { container } = render(<DynamicComponent initialState={{}} />);
    expect(container.firstChild).toBeNull();
  });
});
