"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = getElementPropValues;
var _react = _interopRequireDefault(require("react"));
var _asArray = _interopRequireDefault(require("./asArray.cjs"));
var _getElementPropValue = _interopRequireDefault(require("./getElementPropValue.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

/**
 * Retrieves the values of a specified property from an array of React elements.
 * Handles special React props ("key" and "ref") separately, collecting their values directly.
 * For other props, it collects the values from the elements' props objects.
 *
 * @param {(Array|*)} elements - The array of React elements from which to retrieve the property values.
 * @param {string} propName - The name of the property whose values are to be retrieved.
 * @returns {Array} An array of values for the specified property from the valid React elements.
 *
 * @author Michael Ko
 * @version 1.0.1
 */
function getElementPropValues(elements, propName) {
  const values = [];
  if (elements != null) {
    elements = (0, _asArray.default)(elements);
    const elems = elements.filter(_react.default.isValidElement);
    elems.forEach(elem => {
      values.push((0, _getElementPropValue.default)(elem, propName));
    });
  }
  return values;
}
//# sourceMappingURL=getElementPropValues.cjs.map
