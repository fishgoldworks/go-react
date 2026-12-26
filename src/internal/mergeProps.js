/**
 * MIT License
 * Copyright (c) 2026 Michael Ko.
 */

// Prop names are data, including "__proto__". Avoid invoking Object's
// legacy prototype setter while retaining ordinary own/enumerable properties.
export function setOwnProp(target, key, value) {
  if (key === '__proto__') {
    Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true });
  } else {
    target[key] = value;
  }
}

// Append into a library-owned result without allocating an intermediate
// merged object. The source rules and getter enumeration order are unchanged.
function mergeInto(output, source) {
  if (source == null || typeof source !== 'object') return output;
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (value !== undefined) setOwnProp(output, key, value);
  }
  return output;
}

/**
 * Preserve the existing shallow, left-to-right merge contract: later
 * defined values win, undefined never erases a default, and null is a value.
 * Only own enumerable string properties are merged; no input is mutated.
 */
export default function mergeProps(...sources) {
  const output = {};
  for (const source of sources) {
    if (source == null || typeof source !== 'object') continue;
    for (const key of Object.keys(source)) {
      const value = source[key];
      if (value !== undefined) setOwnProp(output, key, value);
    }
  }
  return output;
}

/**
 * Preserve mapped-getter order before reading caller props. Apply defaults
 * directly; defer forced values in a compact key/value buffer until after callers.
 * This does not cache caller-owned objects or change undefined/prototype handling.
 */
export function mergeWithPolicy(mappedValues, props, policy) {
  const mappedKeys = Object.keys(mappedValues);
  const output = {};
  const forced = [];
  for (let i = 0; i < mappedKeys.length; i++) {
    const key = mappedKeys[i];
    const isForced = Object.prototype.hasOwnProperty.call(policy, key) && policy[key];
    const value = mappedValues[key];
    if (value !== undefined) {
      if (isForced) forced.push(key, value);
      else setOwnProp(output, key, value);
    }
  }
  mergeInto(output, props);
  for (let i = 0; i < forced.length; i += 2) setOwnProp(output, forced[i], forced[i + 1]);
  return output;
}
