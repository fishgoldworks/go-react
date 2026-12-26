"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = findElement;
var _iterateChildElements = _interopRequireDefault(require("../internal/iterateChildElements.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Find the first supplied element-like node accepted by a synchronous predicate.
 * @param {*} elements Element or finite acyclic arrays/iterables of children.
 * @param {Function} predicate (element, encounterIndex) => truthy match.
 * @param {Object} [options] Set deep:true to enter supplied props.children.
 * @returns {Object|undefined} Original node, without rendering or rewriting keys.
 */
function findElement(elements, predicate, options) {
  if (typeof predicate !== 'function') throw new TypeError('findElement requires a predicate function.');
  // Reuse the established structural traversal and IteratorClose rules.
  let index = 0;
  for (const element of (0, _iterateChildElements.default)(elements, (options === null || options === void 0 ? void 0 : options.deep) === true)) {
    if (predicate(element, index++)) return element;
  }
  return undefined;
}
//# sourceMappingURL=findElement.cjs.map
