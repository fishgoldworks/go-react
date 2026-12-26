"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = useComposedRefs;
var _react = require("react");
var _composeRefs = _interopRequireDefault(require("./util/composeRefs.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Memoize ref composition. Keep the number/order of slots fixed; use null for
 * an optional ref. Replacing a slot creates a new callback so React reattaches.
 * @param {...(Function|{current: any}|null|undefined)} refs Ref destinations.
 * @returns {Function} Composed ref, stable while the destinations are unchanged.
 */
function useComposedRefs() {
  for (var _len = arguments.length, refs = new Array(_len), _key = 0; _key < _len; _key++) {
    refs[_key] = arguments[_key];
  }
  // React dependency-array lengths must stay fixed. Fail explicitly rather
  // than returning a stale callback when a caller conditionally changes arity.
  const arity = (0, _react.useRef)(refs.length);
  if (arity.current !== refs.length) {
    throw new TypeError('useComposedRefs requires a fixed number of ref slots; use null for optional refs.');
  }
  return (0, _react.useMemo)(() => (0, _composeRefs.default)(...refs), refs);
}
//# sourceMappingURL=useComposedRefs.cjs.map
