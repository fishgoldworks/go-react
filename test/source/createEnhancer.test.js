import React, { createContext, forwardRef } from 'react';
import { render, screen } from '@testing-library/react';
import createEnhancer, { defaultFormatChildren } from '../../src/createEnhancer';
import '@testing-library/jest-dom';

describe('createEnhancer', () => {
  const BaseComponent = ({ label, size, variant, children, ...rest }) => (
    <div data-testid="component" data-size={size} data-variant={variant} {...rest}>
      {label}
      {children}
    </div>
  );

  test('injects default and forced props using default formatProps', () => {
    const enhancer = createEnhancer({});
    const Enhanced = enhancer(BaseComponent, null, {
      defaultProps: { size: 'md' },
      forcedProps: { variant: 'outlined' }
    });
    render(<Enhanced label="Button" />);
    const el = screen.getByTestId('component');
    expect(el).toHaveAttribute('data-size', 'md');
    expect(el).toHaveAttribute('data-variant', 'outlined');
    expect(el).toHaveTextContent('Button');
  });

  test('uses enhancement object to inject default/forced props', () => {
    const registry = {
      primary: {
        defaultProps: { size: 'lg' },
        forcedProps: { variant: 'contained' }
      }
    };
    const enhancer = createEnhancer({ context: registry });
    const Enhanced = enhancer(BaseComponent, 'primary');
    render(<Enhanced label="Primary" />);
    const el = screen.getByTestId('component');
    expect(el).toHaveAttribute('data-size', 'lg');
    expect(el).toHaveAttribute('data-variant', 'contained');
  });

  test('injects child props with default and forced child enhancements', () => {
    const enhancer = createEnhancer({
      context: {
        tag: {
          defaultChildProps: { className: 'default' },
          forcedChildProps: { role: 'presentation' }
        }
      }
    });
    const Enhanced = enhancer(BaseComponent, 'tag');
    render(
      <Enhanced label="With Children">
        <span data-testid="child" />
      </Enhanced>
    );
    const child = screen.getByTestId('child');
    expect(child).toHaveClass('default');
    expect(child).toHaveAttribute('role', 'presentation');
  });

  // List keys belong to callers; prop injection must preserve identity.
  test('preserves keyed and unkeyed children when adding enhancement props', () => {
    const children = [<span />, <span key="manual" />];
    const enhanced = defaultFormatChildren(children, {
      enhancement: { forcedChildProps: { 'data-enhanced': true } }
    });
    expect(enhanced[0].key).toBeNull();
    expect(enhanced[1].key).toBe('manual');
    expect(enhanced.every((child) => child.props['data-enhanced'] === true)).toBe(true);
    expect(children[0].props['data-enhanced']).toBeUndefined();
  });

  test('formats output using formatOutput if provided', () => {
    const enhancer = createEnhancer({
      context: {
        boxed: () => null
      },
      formatOutput: (rendered) => <div data-testid="wrapper">{rendered}</div>
    });
    const Enhanced = enhancer(() => <div data-testid="original" />, 'boxed');
    render(<Enhanced />);
    expect(screen.getByTestId('wrapper')).toBeInTheDocument();
    expect(screen.getByTestId('original')).toBeInTheDocument();
  });

  test('calls setup and cleanup lifecycle hooks', () => {
    const setup = jest.fn();
    const cleanup = jest.fn();
    const enhancer = createEnhancer({
      context: {},
      setup,
      cleanup
    });
    const Enhanced = enhancer(BaseComponent, 'none');
    const { unmount } = render(<Enhanced />);
    expect(setup).toHaveBeenCalledTimes(1);
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  test('forwards ref if forwardRef is true', () => {
    const enhancer = createEnhancer({
      context: {},
      forwardRef: true
    });
    const RefComponent = forwardRef((props, ref) => (
      <div ref={ref} data-testid="ref-comp">
        {props.label}
      </div>
    ));
    const Enhanced = enhancer(RefComponent, 'none');
    const ref = React.createRef();
    render(<Enhanced label="With Ref" ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLElement);
    expect(ref.current).toHaveTextContent('With Ref');
  });

  test('resolves enhancement lazily via getter', () => {
    const mockLookup = jest.fn().mockReturnValue({ forcedProps: { variant: 'lazy' } });
    const enhancer = createEnhancer({ context: {}, lookup: mockLookup });
    const Enhanced = enhancer(BaseComponent, 'lazy');
    render(<Enhanced label="Lazy" />);
    const el = screen.getByTestId('component');
    expect(el).toHaveAttribute('data-variant', 'lazy');
    expect(mockLookup).toHaveBeenCalledWith({}, 'lazy', expect.any(Object));
  });
});
