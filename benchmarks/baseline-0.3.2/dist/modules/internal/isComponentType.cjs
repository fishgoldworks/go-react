"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = isComponentType;
var _react = _interopRequireDefault(require("react"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** MIT License. Copyright (c) 2026 Michael Ko. */

// Support the documented React 18/19 element types without mistaking an
// already-created element for a component or executing a lazy initializer.
const wrappers = new Set(['react.memo', 'react.forward_ref', 'react.lazy'].map(Symbol.for));
function isComponentType(type) {
  return typeof type === 'string' || typeof type === 'function' || type === _react.default.Fragment || type === _react.default.StrictMode || type === _react.default.Suspense || type === _react.default.Profiler || type != null && typeof type === 'object' && wrappers.has(type.$$typeof);
}
//# sourceMappingURL=isComponentType.cjs.map
