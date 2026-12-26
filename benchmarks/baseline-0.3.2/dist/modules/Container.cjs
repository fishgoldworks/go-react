"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var _react = _interopRequireDefault(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
var _asArray = _interopRequireDefault(require("./util/asArray.cjs"));
var _findElementByProp = _interopRequireDefault(require("./util/findElementByProp.cjs"));
var _findElementsByType = _interopRequireDefault(require("./util/findElementsByType.cjs"));
var _EventComponent = _interopRequireDefault(require("./EventComponent.cjs"));
var _goFns = require("go-fns");
var _mergeProps = _interopRequireDefault(require("./internal/mergeProps.cjs"));
var _pickElementProps = _interopRequireDefault(require("./util/pickElementProps.cjs"));
const _excluded = ["as", "children", "rootProps"],
  _excluded2 = ["onMount", "onUnmount", "onUpdate", "eventContext"];
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */
// Keep the merge contract without prototype-setter side effects.
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _objectWithoutProperties(e, t) { if (null == e) return {}; var o, r, i = _objectWithoutPropertiesLoose(e, t); if (Object.getOwnPropertySymbols) { var n = Object.getOwnPropertySymbols(e); for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]); } return i; }
function _objectWithoutPropertiesLoose(r, e) { if (null == r) return {}; var t = {}; for (var n in r) if ({}.hasOwnProperty.call(r, n)) { if (-1 !== e.indexOf(n)) continue; t[n] = r[n]; } return t; }
/**
 * The Container class provides convenient methods to access child elements by their key, id, index and type
 * and allows handling events on the Container.
 *
 * @example
 * <Container
 *   as="section"
 *   id="my-container"
 *   className="container"
 *   onMount={handleMount}
 * >
 *   <Item id="item1" />
 *   <Item id="item2" />
 *   <OtherItem id="item3" />
 * </Container>
 *
 * @class
 * @extends EventComponent
 * @prop {(string|React.ElementType)} [as='div'] - The type of root element to render.
 * @prop {string} [id] - The id of the root element.
 * @prop {string} [className] - The className of the root element.
 * @prop {object} [style] - The inline styles for the root element.
 * @prop {(React.ReactNode|React.ReactNode[])} [children] - The child elements to render inside the container.
 * @prop {(object|Function)} [rootProps] - Additional props or a function returning them; directly specified valid DOM props override these.
 * @prop {Function} [onMount] - A callback function invoked when the component is mounted.
 * @prop {Function} [onUnmount] - A callback function invoked when the component is about to be unmounted.
 * @prop {Function} [onUpdate] - A callback function invoked when the component is updated.
 *
 * @see EventComponent
 *
 * @author Michael Ko
 * @version 1.0.3
 */
class Container extends _EventComponent.default {
  /**
   * Returns the child element at the specified index.
   *
   * @param {number} index - The index of the child element to retrieve.
   * @returns {(React.ReactNode|undefined)} The child element at the specified index, or undefined if not found.
   * @since 1.0.0
   */
  getChildAt(index) {
    const children = this.props.children;
    // Scalar elements/text are one child, consistent with getChildren().
    return (0, _asArray.default)(children)[index];
  }

  /**
   * Returns a child element with the specified key.
   *
   * @param {string} key - The key of the child element to retrieve.
   * @returns {(React.ReactElement|undefined)} The child element with the specified key, or undefined if not found.
   * @since 1.0.0
   */
  getChildByKey(key) {
    return (0, _findElementByProp.default)(this.props.children, 'key', key);
  }

  /**
   * Returns a child element with the specified id.
   *
   * @param {string} id - The id of the child element to retrieve.
   * @returns {(React.ReactElement|undefined)} The child element with the specified id, or undefined if not found.
   * @since 1.0.0
   */
  getChildById(id) {
    return (0, _findElementByProp.default)(this.props.children, 'id', id);
  }

  /**
   * Returns all child elements of the specified type.
   *
   * @param {React.ElementType} type - The type of the child elements to retrieve.
   * @returns {React.ReactNode[]} An array of child elements of the specified type.
   * @since 1.0.0
   */
  getChildrenByType(type) {
    return (0, _findElementsByType.default)(this.props.children, type);
  }

  /**
   * Returns the children as an array.
   *
   * @returns {React.ReactNode[]} An array of all child elements.
   * @since 1.0.0
   */
  getChildren() {
    const children = this.props.children;
    return (0, _asArray.default)(children);
  }

  /**
   * Renders the container component with a specified root element type and its child elements.
   *
   * @returns {React.ReactElement} The rendered container component.
   * @since 1.0.0
   */
  render() {
    const _this$props = this.props,
      _this$props$as = _this$props.as,
      as = _this$props$as === void 0 ? 'div' : _this$props$as,
      children = _this$props.children,
      rootProps = _this$props.rootProps,
      restProps = _objectWithoutProperties(_this$props, _excluded);

    // A Fragment has no host node; even rootProps must not leak attributes.
    if (as === _react.default.Fragment) return /*#__PURE__*/_react.default.createElement(_react.default.Fragment, null, children);
    const forwardedProps = (0, _pickElementProps.default)(restProps, as);
    const baseRootProps = (0, _goFns.result)(rootProps);
    let rootElemProps = (0, _mergeProps.default)(baseRootProps, forwardedProps);
    if (typeof as === 'string') {
      // Container lifecycle/context props belong to this instance, not the
      // host DOM node. Custom component roots still receive their original props.
      const _rootElemProps = rootElemProps,
        onMount = _rootElemProps.onMount,
        onUnmount = _rootElemProps.onUnmount,
        onUpdate = _rootElemProps.onUpdate,
        eventContext = _rootElemProps.eventContext,
        hostProps = _objectWithoutProperties(_rootElemProps, _excluded2);
      rootElemProps = hostProps;
    }
    // rootProps remains an intentional unfiltered escape hatch (except
    // Container lifecycle props above), not an HTML/security sanitisation layer.
    return /*#__PURE__*/_react.default.createElement(as, rootElemProps, children);
  }
}
Container.propTypes = {
  as: _propTypes.default.oneOfType([_propTypes.default.string, _propTypes.default.elementType]),
  id: _propTypes.default.string,
  className: _propTypes.default.string,
  style: _propTypes.default.shape({}),
  children: _propTypes.default.oneOfType([_propTypes.default.node, _propTypes.default.arrayOf(_propTypes.default.node)]),
  rootProps: _propTypes.default.oneOfType([_propTypes.default.shape({}), _propTypes.default.func]),
  onMount: _propTypes.default.func,
  onUnmount: _propTypes.default.func,
  onUpdate: _propTypes.default.func
};
Container.defaultProps = {
  as: 'div'
};
var _default = exports.default = Container;
//# sourceMappingURL=Container.cjs.map
