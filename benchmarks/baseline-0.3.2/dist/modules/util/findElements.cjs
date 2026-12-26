"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = findElements;
var _iterateChildElements = _interopRequireDefault(require("../internal/iterateChildElements.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Find every supplied element-like node accepted by a synchronous predicate.
 * @param {*} elements Element or finite acyclic arrays/iterables of children.
 * @param {Function} predicate (element, encounterIndex) => truthy match.
 * @param {Object} [options] Set deep:true to enter supplied props.children.
 * @returns {Object[]} Original nodes in depth-first order; duplicates retained.
 */
function findElements(elements, predicate, options) {
  if (typeof predicate !== 'function') throw new TypeError('findElements requires a predicate function.');
  // Share traversal rather than introducing another flatten/key policy.
  const matches = [];
  let index = 0;
  for (const element of (0, _iterateChildElements.default)(elements, (options === null || options === void 0 ? void 0 : options.deep) === true)) {
    if (predicate(element, index++)) matches.push(element);
  }
  return matches;
}
//# sourceMappingURL=findElements.cjs.map
