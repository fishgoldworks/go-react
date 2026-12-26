"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = composeRefs;
var _react = require("react");
/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Compose callback and object refs without losing their detach/cleanup behavior.
 * @param {...(Function|{current: any}|null|undefined)} refs Ref destinations.
 * @returns {Function} A ref callback; React 19 receives an idempotent disposer.
 */
function composeRefs() {
  for (var _len = arguments.length, refs = new Array(_len), _key = 0; _key < _len; _key++) {
    refs[_key] = arguments[_key];
  }
  // Validate configuration before mutating any destination. Legacy string
  // refs are deliberately unsupported; nullish slots are valid placeholders.
  for (const ref of refs) {
    if (ref != null && typeof ref !== 'function' && !(typeof ref === 'object' && 'current' in ref)) {
      throw new TypeError('composeRefs expects callback refs, object refs, or nullish values.');
    }
  }
  let currentCleanup;
  return function composedRef(node) {
    if (currentCleanup) currentCleanup();
    if (node == null) return;
    const cleanups = [];
    let released = false;
    function release() {
      if (released) return;
      released = true;
      if (currentCleanup === release) currentCleanup = undefined;
      // One failing cleanup cannot strand the other refs. Preserve the
      // first thrown value (even undefined), after all destinations are released.
      let failed = false;
      let firstError;
      for (const cleanup of cleanups) {
        try {
          cleanup();
        } catch (error) {
          if (!failed) {
            failed = true;
            firstError = error;
          }
        }
      }
      if (failed) throw firstError;
    }
    try {
      for (const ref of refs) {
        if (ref == null) continue;
        if (typeof ref === 'function') {
          const cleanup = ref(node);
          cleanups.push(typeof cleanup === 'function' ? cleanup : () => {
            ref(null);
          });
        } else {
          ref.current = node;
          cleanups.push(() => {
            ref.current = null;
          });
        }
      }
    } catch (error) {
      // Roll back successful attachments without masking the attach error.
      try {
        release();
      } catch {/* The original attachment failure takes precedence. */}
      throw error;
    }
    currentCleanup = release;
    // React 18 warns on callback cleanup returns; retain the disposer for
    // its null-detach path. React 19 can invoke the returned disposer directly.
    return Number.parseInt(_react.version, 10) >= 19 ? release : undefined;
  };
}
//# sourceMappingURL=composeRefs.cjs.map
