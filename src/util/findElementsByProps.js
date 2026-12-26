/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import { isEqual } from 'go-equality';
import visitChildElements from '../internal/visitChildElements';
import { getElementSpecialPropValue } from './getElementPropValue';

/**
 * Searches through an array of elements to find all elements that match the specified properties.
 * The function compares the properties of each element to the provided props using deep equality.
 * If the `options.deep` flag is set to true, it will also traverse children recursively.
 *
 * @param {(Array|*)} elements - The array of elements to search through.
 * @param {Object} props - An object containing the properties to match.
 * @param {Object} [options] - Optional settings. Pass `{ deep: true }` to enable deep traversal.
 * @returns {React.ReactElement[]} An array of React elements that match the specified properties.
 *
 * @author Michael Ko
 * @version 1.1.0
 */
export default function findElementsByProps(elements, props, options) {
  if (elements == null || props == null) return [];

  const propNames = Object.keys(props);
  const result = [];

  // Traverse nested arrays consistently with the other search helpers.
  // Special keys/refs use the same descriptor-safe access as findElementByProp.
  visitChildElements(elements, options?.deep === true, child => {
    if (propNames.every((name) => isEqual(
      name === 'key' || name === 'ref' ? getElementSpecialPropValue(child, name) : child.props[name],
      props[name]
    ))) {
      result.push(child);
    }
  });
  return result;
}
