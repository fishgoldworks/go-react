"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createSourceReader;
var _react = require("react");
/**
 * MIT License
 * Copyright (c) 2026 Michael Ko.
 */

/**
 * Select a hook once at factory creation, never pass a static value to
 * useContext, and preserve falsy values and null context-provider values.
 * `auto` recognises the React 18/19 context brand for compatibility; `static`
 * and `context` make the caller's intent explicit. Provider fields are not a test.
 * This is a package-internal adapter, not a general-purpose React type validator.
 */
function createSourceReader(source) {
  let sourceType = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'auto';
  if (!['auto', 'static', 'context'].includes(sourceType)) {
    throw new TypeError('sourceType must be "auto", "static", or "context".');
  }

  // Explicit static mode does not inspect caller-owned objects at all.
  const isContext = sourceType !== 'static' && source != null && typeof source === 'object' && source.$$typeof === Symbol.for('react.context');
  if (sourceType === 'context' && !isContext) {
    throw new TypeError('sourceType "context" requires a context created by React.createContext.');
  }
  function useContextSource() {
    return (0, _react.useContext)(source);
  }
  function useStaticSource() {
    return source;
  }
  return sourceType === 'context' || sourceType === 'auto' && isContext ? useContextSource : useStaticSource;
}
//# sourceMappingURL=createSourceReader.cjs.map
