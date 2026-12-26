"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = mergeProps;
exports.setOwnProp = setOwnProp;
/**
 * MIT License
 * Copyright (c) 2026 Michael Ko.
 */

// Prop names are data, including "__proto__". Avoid invoking Object's
// legacy prototype setter while retaining ordinary own/enumerable properties.
function setOwnProp(target, key, value) {
  if (key === '__proto__') {
    Object.defineProperty(target, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  } else {
    target[key] = value;
  }
}

/**
 * Preserve the existing shallow, left-to-right merge contract: later
 * defined values win, undefined never erases a default, and null is a value.
 * Only own enumerable string properties are merged; no input is mutated.
 */
function mergeProps() {
  const output = {};
  for (var _len = arguments.length, sources = new Array(_len), _key = 0; _key < _len; _key++) {
    sources[_key] = arguments[_key];
  }
  for (const source of sources) {
    if (source == null || typeof source !== 'object') continue;
    for (const key of Object.keys(source)) {
      const value = source[key];
      if (value !== undefined) setOwnProp(output, key, value);
    }
  }
  return output;
}
//# sourceMappingURL=mergeProps.cjs.map
