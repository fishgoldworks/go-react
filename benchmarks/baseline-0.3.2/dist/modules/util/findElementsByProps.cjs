"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = findElementsByProps;
var _goEquality = require("go-equality");
var _iterateChildElements = _interopRequireDefault(require("../internal/iterateChildElements.cjs"));
var _getElementPropValue = require("./getElementPropValue.cjs");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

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
function findElementsByProps(elements, props, options) {
  if (elements == null || props == null) return [];
  const propNames = Object.keys(props);
  const result = [];

  // Traverse nested arrays consistently with the other search helpers.
  // Special keys/refs use the same descriptor-safe access as findElementByProp.
  for (const child of (0, _iterateChildElements.default)(elements, (options === null || options === void 0 ? void 0 : options.deep) === true)) {
    if (propNames.every(name => (0, _goEquality.isEqual)(name === 'key' || name === 'ref' ? (0, _getElementPropValue.getElementSpecialPropValue)(child, name) : child.props[name], props[name]))) {
      result.push(child);
    }
  }
  return result;
}
//# sourceMappingURL=findElementsByProps.cjs.map
