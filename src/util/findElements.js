/** MIT License. Copyright (c) 2026 Michael Ko. */
import visitChildElements from '../internal/visitChildElements';

/**
 * Find every supplied element-like node accepted by a synchronous predicate.
 * @param {*} elements Element or finite acyclic arrays/iterables of children.
 * @param {Function} predicate (element, encounterIndex) => truthy match.
 * @param {Object} [options] Set deep:true to enter supplied props.children.
 * @returns {Object[]} Original nodes in depth-first order; duplicates retained.
 */
export default function findElements(elements, predicate, options) {
  if (typeof predicate !== 'function') throw new TypeError('findElements requires a predicate function.');
  // Share traversal rather than introducing another flatten/key policy.
  const matches = [];
  let index = 0;
  visitChildElements(elements, options?.deep === true, element => {
    if (predicate(element, index++)) matches.push(element);
  });
  return matches;
}
