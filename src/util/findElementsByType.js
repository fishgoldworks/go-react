/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import visitChildElements from '../internal/visitChildElements';

/**
 * Searches through an array of elements to find all elements that match the specified type.
 * Can optionally traverse all nested children recursively.
 *
 * @param {(Array|*)} elements - The array of elements to search through.
 * @param {React.ElementType} type - The type to match.
 * @param {Object} [options]
 * @param {boolean} [options.deep=false] - If true, recursively searches nested children.
 * @returns {React.ReactElement[]} An array of React elements that match the specified type.
 */
export default function findElementsByType(elements, type, options) {
  const result = [];
  // Ignore missing types and primitive nodes, while treating nested arrays
  // as transparent containers even when deep traversal is disabled.
  if (type == null) return result;
  visitChildElements(elements, options?.deep === true, child => {
    if (child.type === type) result.push(child);
  });
  return result;
}
