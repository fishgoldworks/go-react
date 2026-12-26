/** MIT License. Copyright (c) 2026 Michael Ko. */
import visitChildElements from '../internal/visitChildElements';

/**
 * Find the first supplied element-like node accepted by a synchronous predicate.
 * @param {*} elements Element or finite acyclic arrays/iterables of children.
 * @param {Function} predicate (element, encounterIndex) => truthy match.
 * @param {Object} [options] Set deep:true to enter supplied props.children.
 * @returns {Object|undefined} Original node, without rendering or rewriting keys.
 */
export default function findElement(elements, predicate, options) {
  if (typeof predicate !== 'function') throw new TypeError('findElement requires a predicate function.');
  // Reuse the established structural traversal and IteratorClose rules.
  let index = 0;
  return visitChildElements(elements, options?.deep === true,
    element => predicate(element, index++));
}
