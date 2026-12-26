"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = FilteredChildren;
var _react = _interopRequireDefault(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
var _goEquality = require("go-equality");
var _getElementPropValue = require("./util/getElementPropValue.cjs");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

/**
 * A React component that conditionally renders its children based on specified filtering criteria.
 * This component supports filtering by type, props, or custom logic provided via a function.
 *
 * @example
 * // Renders every Item component with the `active` prop set to `true`.
 * <FilteredChildren
 *   filterByType={Item}
 *   filterByProps={{ active: true }}
 * >
 *   <Item active />
 *   <Item active={false} />
 *   <AnotherComponent />
 * </FilteredChildren>
 *
 * @param {(React.ReactNode|React.ReactNode[])} [props.children] - The child elements to render inside the container.
 * @param {Function} [props.filter] - A predicate function that determines whether a child should be rendered based on the child itself and its index. It should return `true` if the child passes the filter.
 * @param {(string|React.ElementType)} [props.filterByType] - A React component type or a string representing an HTML element name that children must match to be rendered.
 * @param {(object|Function)} [props.filterByProps] - An object specifying props that children must have to be rendered, or a function that determines whether the props of a child satisfy certain conditions.
 *
 * @author Michael Ko
 * @version 1.1.0
 */
function FilteredChildren(props) {
  let children = props.children,
    filter = props.filter,
    filterByType = props.filterByType,
    filterByProps = props.filterByProps;
  if (filter == null && filterByType == null && filterByProps == null) {
    return children;
  }

  // Nullish scalar children represent no entries, just as before. Keep the
  // original one-level predicate/index contract rather than flattening children.
  if (children == null) return children;
  const matches = (child, index) => {
    if (filter != null) {
      if (!filter(child, index)) {
        return false;
      }
    }
    if (filterByType != null) {
      if (/*#__PURE__*/_react.default.isValidElement(child) ? filterByType !== child.type : filterByType !== typeof child) {
        return false;
      }
    }

    // Text, numbers, booleans and null are valid children but have no props.
    // Prop predicates apply only to elements; type/general predicates still retain
    // their existing access to non-element entries and original array indices.
    if (filterByProps != null && ! /*#__PURE__*/_react.default.isValidElement(child)) return false;
    if (typeof filterByProps === 'function') {
      if (!filterByProps(child.props, index)) {
        return false;
      }
      // Object dictionaries need not inherit from this realm's Object.prototype.
    } else if (filterByProps !== null && typeof filterByProps === 'object') {
      const propNames = Object.keys(filterByProps);
      if (!propNames.every(name => {
        // Read both key and ref through the shared warning-safe accessor.
        return (0, _goEquality.isEqual)(name === 'key' || name === 'ref' ? (0, _getElementPropValue.getElementSpecialPropValue)(child, name) : child.props[name], filterByProps[name]);
      })) {
        return false;
      }
    }
    return true;
  };

  // Filtering must not move surviving unkeyed children into a sibling's
  // React position: doing so transfers DOM/input/hook state to the wrong child.
  // Leave null placeholders in arrays, preserve sparse/nested structure and raw
  // keys, and do not introduce an array wrapper around scalar children.
  return Array.isArray(children) ? children.map((child, index) => matches(child, index) ? child : null) : matches(children, 0) ? children : null;
}
FilteredChildren.propTypes = {
  children: _propTypes.default.oneOfType([_propTypes.default.node, _propTypes.default.arrayOf(_propTypes.default.node)]),
  filter: _propTypes.default.func,
  filterByType: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.elementType]),
  filterByProps: _propTypes.default.oneOfType([_propTypes.default.shape({}), _propTypes.default.func])
};
//# sourceMappingURL=FilteredChildren.cjs.map
