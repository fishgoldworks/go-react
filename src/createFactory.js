/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import React from 'react';
import withoutCallerRef from './internal/withoutCallerRef';
// Merge caller-owned prop names without prototype-setter side effects.
import withDefaults from './internal/mergeProps';
import isComponentType from './internal/isComponentType';

export const DEFAULT_VARIANT_NAME = 'default';

export const DEFAULT_MAP_PROPS = (props, { variantProp }) => {
  const { [variantProp]: _, ...rest } = props;
  return rest;
};

/**
 * Creates a factory function for generating React components based on a variant.
 *
 * @param {Object.<string, React.ElementType>} componentFactories - An object mapping variant names to factory functions that return React components.
 * @param {Object} [options={}] - Optional settings.
 * @param {string} [options.variantProp='variant'] - The prop name used to determine which variant component to render.
 * @param {string} [options.defaultVariant=DEFAULT_VARIANT_NAME] - The default variant to use if none is specified.
 * @param {function|null} [options.mapProps=DEFAULT_MAP_PROPS] - Function to map props before passing them to the component factory.
 *   - Signature: `(props, { variantProp, defaultVariant }) => newProps`.
 *   - By default, removes the variant prop.
 *   - If `null`, all props (including the variant prop) are passed through.
 * @param {'empty'|'default'|'throw'} [options.unknownVariant='empty'] - Missing/invalid variant policy.
 * @param {boolean} [options.forwardRef=false] - Forward refs to the selected type.
 * @returns {function} A React component that renders the appropriate variant component.
 *
 * @author Michael Ko
 * @version 1.3.0
 */
export default function createFactory(componentFactories, options = {}) {
  const {
    variantProp = 'variant', defaultVariant = DEFAULT_VARIANT_NAME,
    mapProps = DEFAULT_MAP_PROPS, unknownVariant = 'empty', forwardRef = false
  } = options;
  // Invalid configuration fails at factory creation. Missing variants
  // retain the legacy empty behavior unless a stricter policy is selected.
  if (!componentFactories || typeof componentFactories !== 'object' || Array.isArray(componentFactories) ||
      !['empty', 'default', 'throw'].includes(unknownVariant) ||
      (mapProps !== null && typeof mapProps !== 'function') || typeof forwardRef !== 'boolean') {
    throw new TypeError('Invalid createFactory registry, mapProps, unknownVariant, or forwardRef.');
  }
  const defaultProps = { [variantProp]: defaultVariant };
  const getVariant = key => Object.prototype.hasOwnProperty.call(componentFactories, key)
    ? componentFactories[key] : undefined;

  function Factory(props, ref) {
    const mergedProps = withDefaults(defaultProps, withoutCallerRef(props));
    const variant = mergedProps[variantProp];
    let ComponentFactory = getVariant(variant);
    if (!isComponentType(ComponentFactory)) {
      if (unknownVariant === 'throw') {
        throw new RangeError(`Unknown or unsupported component variant: ${String(variant)}.`);
      }
      if (unknownVariant === 'default') ComponentFactory = getVariant(defaultVariant);
      if (!isComponentType(ComponentFactory)) return undefined;
    }
    const mappedProps = mapProps ? mapProps(mergedProps, { variantProp, defaultVariant }) : mergedProps;
    // Let React render component boundaries, including memo/forwardRef/lazy.
    // An explicitly forwarded ref takes precedence over a mapper-generated ref.
    return forwardRef && ref != null
      ? <ComponentFactory {...mappedProps} ref={ref} />
      : <ComponentFactory {...mappedProps} />;
  }
  const Wrapper = forwardRef ? React.forwardRef(Factory) : Factory;
  Wrapper.displayName = 'Factory';
  return Wrapper;
}
