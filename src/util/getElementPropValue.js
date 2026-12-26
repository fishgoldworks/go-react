/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import React from 'react';

export function getElementSpecialPropValue(element, propName) {
  if (propName === 'key') {
    return element?.key;
  }

  const props = element?.props;
  const propsDescriptor = Object.getOwnPropertyDescriptor(props ?? {}, 'ref');
  if (propsDescriptor && !propsDescriptor.get?.isReactWarning) {
    return propsDescriptor.get ? Reflect.apply(propsDescriptor.get, props, []) : propsDescriptor.value;
  }

  const elementDescriptor = Object.getOwnPropertyDescriptor(element ?? {}, 'ref');
  if (elementDescriptor && !elementDescriptor.get?.isReactWarning) {
    return elementDescriptor.get ? Reflect.apply(elementDescriptor.get, element, []) : elementDescriptor.value;
  }

  return undefined;
}

/**
 * Retrieves the value of a specified property from a given React element.
 * Handles special React props ("key" and "ref") separately, returning their values directly.
 * For other props, it retrieves the value from the element's props object.
 *
 * @param {React.ReactElement} element - The React element from which to retrieve the property value.
 * @param {string} propName - The name of the property whose value is to be retrieved.
 * @returns {(*|undefined)} The value of the specified property, or undefined if the property does not exist or the element is not a valid React element.
 *
 * @author Michael Ko
 * @version 1.0.0
 */
export default function getElementPropValue(element, propName) {
  if (React.isValidElement(element)) {
    switch (propName) {
      case 'key':
      case 'ref':
        return getElementSpecialPropValue(element, propName);
      default:
        return element.props?.[propName];
    }
  }
  return undefined;
}
