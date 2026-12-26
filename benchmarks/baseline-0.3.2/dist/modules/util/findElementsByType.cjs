"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = findElementsByType;
var _iterateChildElements = _interopRequireDefault(require("../internal/iterateChildElements.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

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
function findElementsByType(elements, type, options) {
  const result = [];
  // Ignore missing types and primitive nodes, while treating nested arrays
  // as transparent containers even when deep traversal is disabled.
  if (type == null) return result;
  for (const child of (0, _iterateChildElements.default)(elements, (options === null || options === void 0 ? void 0 : options.deep) === true)) {
    if (child.type === type) result.push(child);
  }
  return result;
}
//# sourceMappingURL=findElementsByType.cjs.map
