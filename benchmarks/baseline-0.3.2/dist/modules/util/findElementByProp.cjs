"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = findElementByProp;
var _iterateChildElements = _interopRequireDefault(require("../internal/iterateChildElements.cjs"));
var _getElementPropValue = require("./getElementPropValue.cjs");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

// Use the prototype method explicitly for older runtimes, null-prototype
// dictionaries, and objects that shadow hasOwnProperty. No Object.hasOwn polyfill.
const hasOwnProperty = Object.prototype.hasOwnProperty;

/**
 * Searches through an array of elements to find an element based on a specified property name and value.
 * Handles special React props ("key" and "ref") separately. If only the propName is provided, it finds the
 * first element that has the specified property, regardless of its value.
 * Arrays/iterables are transparent and raw keys are preserved. The
 * `options.deep` flag additionally searches descendant elements' props.children.
 *
 * @param {(Array|*)} elements - The array of elements to search through.
 * @param {string} propName - The name of the property to search for.
 * @param {*} [propValue] - The value of the property to match. If not provided, the function searches for the presence of the property.
 * @param {Object} [options] - Optional settings.
 * @param {boolean} [options.deep=false] - Whether to search recursively through all descendant elements.
 * @returns {(React.ReactElement|undefined)} The first React element that matches the property name and value, or undefined if no matching element is found.
 *
 * @author Michael Ko
 * @version 1.0.2
 */
function findElementByProp(elements, propName, propValue) {
  let options = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : {};
  // Capture the presence-vs-value contract once, rather than changing it
  // during recursion. Only element-like objects can match an undefined prop.
  const hasValue = arguments.length > 2;
  for (const child of (0, _iterateChildElements.default)(elements, (options === null || options === void 0 ? void 0 : options.deep) === true)) {
    let isMatch;
    switch (propName) {
      case 'key':
      case 'ref':
        {
          const hasProp = hasOwnProperty.call(child, propName) || hasOwnProperty.call(child.props, propName);
          isMatch = hasValue ? (0, _getElementPropValue.getElementSpecialPropValue)(child, propName) === propValue : hasProp;
          break;
        }
      default:
        isMatch = hasValue ? child.props[propName] === propValue : hasOwnProperty.call(child.props, propName);
    }
    if (isMatch) return child;
  }
  return undefined;
}
//# sourceMappingURL=findElementByProp.cjs.map
