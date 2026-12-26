"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = getComponentName;
/** MIT License. Copyright (c) 2026 Michael Ko. */
// Internal diagnostic names; never initialize lazy components to name them.
function getComponentName(Component) {
  var _Component$render, _Component$render2, _Component$type, _Component$type2;
  if (typeof Component === 'string') return Component;
  return (Component === null || Component === void 0 ? void 0 : Component.displayName) || (Component === null || Component === void 0 ? void 0 : Component.name) || (Component === null || Component === void 0 || (_Component$render = Component.render) === null || _Component$render === void 0 ? void 0 : _Component$render.displayName) || (Component === null || Component === void 0 || (_Component$render2 = Component.render) === null || _Component$render2 === void 0 ? void 0 : _Component$render2.name) || (Component === null || Component === void 0 || (_Component$type = Component.type) === null || _Component$type === void 0 ? void 0 : _Component$type.displayName) || (Component === null || Component === void 0 || (_Component$type2 = Component.type) === null || _Component$type2 === void 0 ? void 0 : _Component$type2.name) || 'Component';
}
//# sourceMappingURL=getComponentName.cjs.map
