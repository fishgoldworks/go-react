"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
exports.pickElementProps = pickElementProps;
var _react = _interopRequireDefault(require("react"));
var _pickValidDomProps = _interopRequireDefault(require("./pickValidDomProps.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

/**
 * Picks the props that should be forwarded to a rendered "element"
 * based on the `type` (often an `as` prop).
 *
 * Behaviour:
 * - If `props` is null/undefined → returned as-is.
 * - If `type` is `React.Fragment` → returns an empty object (no DOM node to attach props to).
 * - If `type` is a string tag name (e.g. "div", "input") →
 *     returns only props that are valid DOM attributes for that tag.
 * - Otherwise (`type` is a custom component / function / class / object) →
 *     returns the original `props` without filtering.
 *
 * This is intended for components that support an `as` prop and need
 * consistent, safe prop forwarding to host elements, fragments, or
 * custom components.
 *
 * @param {Object|null|undefined} props
 *   The full props object to filter/forward.
 * @param {string|React.ComponentType|typeof React.Fragment} type
 *   The render target: tag name, Fragment, or component.
 * @returns {Object|null|undefined}
 *   A props object appropriate for `type`.
 *
 * @version 1.0.0
 * @author Michael Ko
 */
function pickElementProps(props, type) {
  if (props == null) {
    return props;
  }

  // No actual DOM node for Fragment
  if (type === _react.default.Fragment) {
    return {};
  }

  // Host DOM element: filter to known DOM props
  if (typeof type === 'string') {
    return (0, _pickValidDomProps.default)(props, type);
  }

  // Custom component / anything else: pass everything through
  return props;
}
var _default = exports.default = pickElementProps;
//# sourceMappingURL=pickElementProps.cjs.map
