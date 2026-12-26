import React from 'react';
import { render, screen } from '@testing-library/react';
import createFactory from '../../src/createFactory';
import '@testing-library/jest-dom';

describe('createFactory', () => {
  const DefaultComponent = ({ label, variant }) => (
    <div data-testid="default">
      {label} {variant && `(variant: ${variant})`}
    </div>
  );

  const PrimaryComponent = ({ label, variant }) => (
    <div data-testid="primary">
      {label} {variant && `(variant: ${variant})`}
    </div>
  );

  const SecondaryComponent = ({ label, children, variant }) => (
    <div data-testid="secondary">
      {label} {variant && `(variant: ${variant})`}
      {children}
    </div>
  );

  const factories = {
    default: DefaultComponent,
    primary: PrimaryComponent,
    secondary: SecondaryComponent
  };

  test('renders default variant when no variant is specified', () => {
    const Factory = createFactory(factories);
    render(<Factory label="Hello" />);
    expect(screen.getByTestId('default')).toHaveTextContent('Hello');
    // variant should not appear because default mapProps strips it
    expect(screen.getByTestId('default')).not.toHaveTextContent('variant:');
  });

  test('renders specific variant when specified', () => {
    const Factory = createFactory(factories);
    render(<Factory variant="primary" label="World" />);
    expect(screen.getByTestId('primary')).toHaveTextContent('World');
    // variant should not appear because default mapProps strips it
    expect(screen.getByTestId('primary')).not.toHaveTextContent('variant:');
  });

  test('passes children to the rendered variant', () => {
    const Factory = createFactory(factories);
    render(
      <Factory variant="secondary" label="With Child">
        <span data-testid="child">Child</span>
      </Factory>
    );
    const container = screen.getByTestId('secondary');
    expect(container).toHaveTextContent('With Child');
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  test('returns undefined if variant is not found', () => {
    const Factory = createFactory(factories);
    const { container } = render(<Factory variant="unknown" label="X" />);
    expect(container.firstChild).toBeNull();
  });

  test('uses custom default variant if provided', () => {
    const CustomDefault = ({ label }) => <div data-testid="custom-default">{label}</div>;
    const Factory = createFactory({ custom: CustomDefault }, { defaultVariant: 'custom' });
    render(<Factory label="Custom Default" />);
    expect(screen.getByTestId('custom-default')).toHaveTextContent('Custom Default');
  });

  test('uses custom mapProps to rename props', () => {
    const RenamedComponent = ({ customLabel }) => <div data-testid="renamed">{customLabel}</div>;
    const Factory = createFactory(
      { renamed: RenamedComponent },
      {
        mapProps: (props) => ({ customLabel: props.label })
      }
    );
    render(<Factory variant="renamed" label="Mapped" />);
    expect(screen.getByTestId('renamed')).toHaveTextContent('Mapped');
  });

  test('passes all props including variant if mapProps is null', () => {
    const ShowVariantComponent = ({ label, variant }) => (
      <div data-testid="show-variant">
        {label} (variant: {variant})
      </div>
    );
    const Factory = createFactory(
      { show: ShowVariantComponent },
      {
        mapProps: null
      }
    );
    render(<Factory variant="show" label="Keep Variant" />);
    expect(screen.getByTestId('show-variant')).toHaveTextContent('Keep Variant');
    // Should include the variant prop too
    expect(screen.getByTestId('show-variant')).toHaveTextContent('(variant: show)');
  });

  // --- Tests for variantProp + options passed to mapProps ---

  test('supports custom selector prop via options.variantProp', () => {
    const Factory = createFactory(factories, { variantProp: 'type' });
    render(<Factory type="primary" label="By Type" />);
    expect(screen.getByTestId('primary')).toHaveTextContent('By Type');
  });

  test('defaulting applies to the custom selector prop (variantProp)', () => {
    // When `type` is not provided, it should default to 'default'
    const Factory = createFactory(factories, { variantProp: 'type' });
    render(<Factory label="Default By Type" />);
    expect(screen.getByTestId('default')).toHaveTextContent('Default By Type');
  });

  test('with custom variantProp, the DEFAULT_MAP_PROPS strips that selector prop by default', () => {
    // Since DEFAULT_MAP_PROPS now uses (props, options) and strips options.variantProp,
    // it should remove `type` from child props when variantProp = 'type'
    const EchoType = ({ label, type }) => (
      <div data-testid="echo-type">
        {label} {type ? `(type: ${type})` : ''}
      </div>
    );
    const Factory = createFactory({ echo: EchoType }, { variantProp: 'type', defaultVariant: 'echo' });

    render(<Factory type="echo" label="No Type In Child" />);
    expect(screen.getByTestId('echo-type')).toHaveTextContent('No Type In Child');
    expect(screen.getByTestId('echo-type')).not.toHaveTextContent('(type: echo)');
  });

  test('with custom variantProp, mapProps: null keeps the selector prop', () => {
    const EchoType = ({ label, type }) => (
      <div data-testid="echo-type-pass">
        {label} {type ? `(type: ${type})` : ''}
      </div>
    );
    const Factory = createFactory({ echo: EchoType }, { variantProp: 'type', defaultVariant: 'echo', mapProps: null });

    render(<Factory type="echo" label="Pass Type" />);
    expect(screen.getByTestId('echo-type-pass')).toHaveTextContent('Pass Type');
    expect(screen.getByTestId('echo-type-pass')).toHaveTextContent('(type: echo)');
  });

  test('custom mapProps receives (props, options) and can use options.variantProp', () => {
    const EchoType = ({ label, type }) => (
      <div data-testid="echo-type-custom">
        {label} {type ? `(type: ${type})` : ''}
      </div>
    );

    const mapPropsMock = jest.fn((props, options) => {
      // remove whatever the active selector prop is
      const { [options.variantProp]: _omit, ...rest } = props;
      return rest;
    });

    const Factory = createFactory(
      { echo: EchoType },
      { variantProp: 'type', defaultVariant: 'echo', mapProps: mapPropsMock }
    );

    render(<Factory type="echo" label="Custom Mapper" />);
    const el = screen.getByTestId('echo-type-custom');
    expect(el).toHaveTextContent('Custom Mapper');
    // Confirm the selector prop was removed by the custom mapper
    expect(el).not.toHaveTextContent('(type: echo)');

    // Assert mapProps received both args with expected values
    expect(mapPropsMock).toHaveBeenCalledTimes(1);
    const [receivedProps, receivedOptions] = mapPropsMock.mock.calls[0];

    expect(receivedProps).toEqual(expect.objectContaining({ label: 'Custom Mapper', type: 'echo' }));
    expect(receivedOptions).toEqual(expect.objectContaining({ variantProp: 'type' }));
  });

  test('works with custom variantProp and custom defaultVariant together', () => {
    const CustomDefaultByType = ({ label }) => <div data-testid="custom-default-by-type">{label}</div>;
    const Factory = createFactory({ custom: CustomDefaultByType }, { variantProp: 'type', defaultVariant: 'custom' });

    render(<Factory label="Custom Default By Type" />);
    expect(screen.getByTestId('custom-default-by-type')).toHaveTextContent('Custom Default By Type');
  });

  test('returns undefined if custom variantProp value does not match any factory', () => {
    const Factory = createFactory(factories, { variantProp: 'mode' });
    const { container } = render(<Factory mode="does-not-exist" label="X" />);
    expect(container.firstChild).toBeNull();
  });
});
