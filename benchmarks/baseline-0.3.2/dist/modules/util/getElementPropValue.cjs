"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = getElementPropValue;
exports.getElementSpecialPropValue = getElementSpecialPropValue;
var _react = _interopRequireDefault(require("react"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

function getElementSpecialPropValue(element, propName) {
  var _propsDescriptor$get, _elementDescriptor$ge;
  if (propName === 'key') {
    return element === null || element === void 0 ? void 0 : element.key;
  }
  const propsDescriptor = Object.getOwnPropertyDescriptor((element === null || element === void 0 ? void 0 : element.props) ?? {}, 'ref');
  if (propsDescriptor && !((_propsDescriptor$get = propsDescriptor.get) !== null && _propsDescriptor$get !== void 0 && _propsDescriptor$get.isReactWarning)) {
    return propsDescriptor.get ? propsDescriptor.get.call(element.props) : propsDescriptor.value;
  }
  const elementDescriptor = Object.getOwnPropertyDescriptor(element ?? {}, 'ref');
  if (elementDescriptor && !((_elementDescriptor$ge = elementDescriptor.get) !== null && _elementDescriptor$ge !== void 0 && _elementDescriptor$ge.isReactWarning)) {
    return elementDescriptor.get ? elementDescriptor.get.call(element) : elementDescriptor.value;
  }
  return undefined;
}

/**
 * Retrieves the value of a specified property from a given React element.
 * Handles special React props ("key" and "ref") separately, returning their values directly.
 * For other props, it retrieves the value from the element's props object.
 *
 * @param {React.ReactElement} element - The React element from which to retrieve the property value.
 * @param {string} propName - The name of the property whose value is to be retrieved.
 * @returns {(*|undefined)} The value of the specified property, or undefined if the property does not exist or the element is not a valid React element.
 *
 * @author Michael Ko
 * @version 1.0.0
 */
function getElementPropValue(element, propName) {
  var _element$props;
  if (/*#__PURE__*/_react.default.isValidElement(element)) {
    switch (propName) {
      case 'key':
      case 'ref':
        return getElementSpecialPropValue(element, propName);
      default:
        return (_element$props = element.props) === null || _element$props === void 0 ? void 0 : _element$props[propName];
    }
  }
  return undefined;
}
//# sourceMappingURL=getElementPropValue.cjs.map
