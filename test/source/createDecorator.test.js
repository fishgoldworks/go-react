import React from 'react';
import { render, screen } from '@testing-library/react';
import createDecorator from '../../src/createDecorator';
import '@testing-library/jest-dom';

// Sample decorators
const Red = ({ children }) => <div data-testid="red">{children}</div>;
const Blue = ({ children }) => <div data-testid="blue">{children}</div>;
const Border = ({ border, children }) => <div data-testid={`border-${border}`}>{children}</div>;

describe('createDecorator', () => {
  test('applies decorators in default (first-to-last) order', () => {
    const Decorator = createDecorator({
      withRed: Red,
      withBlue: Blue
    });

    render(
      <Decorator withRed withBlue>
        <span data-testid="child" />
      </Decorator>
    );

    const blue = screen.getByTestId('blue');
    const red = screen.getByTestId('red');
    const child = screen.getByTestId('child');

    expect(blue).toContainElement(red);
    expect(red).toContainElement(child);
  });

  test('applies decorators in last-to-first order', () => {
    const Decorator = createDecorator({ withRed: Red, withBlue: Blue }, { order: 'last-to-first' });

    render(
      <Decorator withRed withBlue>
        <span data-testid="child" />
      </Decorator>
    );

    const red = screen.getByTestId('red');
    const blue = screen.getByTestId('blue');
    const child = screen.getByTestId('child');

    expect(red).toContainElement(blue);
    expect(blue).toContainElement(child);
  });

  test('applies decorators in explicit order', () => {
    const Decorator = createDecorator({ withRed: Red, withBlue: Blue }, { order: ['withBlue', 'withRed'] });

    render(
      <Decorator withRed withBlue>
        <span data-testid="child" />
      </Decorator>
    );

    const red = screen.getByTestId('red');
    const blue = screen.getByTestId('blue');
    const child = screen.getByTestId('child');

    expect(red).toContainElement(blue);
    expect(blue).toContainElement(child);
  });

  test('passes parameters to decorator via props', () => {
    const Decorator = createDecorator({
      withBorder: Border
    });

    render(
      <Decorator withBorder={{ border: 'solid' }}>
        <span data-testid="child" />
      </Decorator>
    );

    const wrapper = screen.getByTestId('border-solid');
    expect(wrapper).toBeInTheDocument();
    expect(wrapper).toContainElement(screen.getByTestId('child'));
  });

  test('ignores props without matching decorators', () => {
    const Decorator = createDecorator({ withRed: Red });

    render(
      <Decorator withBlue withRed>
        <span data-testid="child" />
      </Decorator>
    );

    // Only "withRed" should apply
    expect(screen.queryByTestId('blue')).not.toBeInTheDocument();
    expect(screen.getByTestId('red')).toContainElement(screen.getByTestId('child'));
  });

  test('handles invalid order gracefully', () => {
    console.warn = jest.fn();
    const Decorator = createDecorator({ withRed: Red, withBlue: Blue }, { order: 'invalid-order' });

    render(
      <Decorator withRed withBlue>
        <span data-testid="child" />
      </Decorator>
    );

    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid decorator order value'));
    expect(screen.getByTestId('blue')).toContainElement(screen.getByTestId('red'));
  });

  test('renders children as-is if no decorators are matched', () => {
    const Decorator = createDecorator({});

    render(
      <Decorator>
        <span data-testid="child" />
      </Decorator>
    );

    expect(screen.getByTestId('child')).toBeInTheDocument();
  });
});
