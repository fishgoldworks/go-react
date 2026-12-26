"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = asArray;
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

/**
 * Converts a given value to an array. If the value is already an array, it is returned as is.
 * If the value is not null or undefined, it is wrapped in an array. If the value is null or
 * undefined, an empty array is returned.
 *
 * @param {*} value - The value to be converted to an array.
 * @returns {Array} An array containing the value, or the value itself if it is already an array, or an empty array if the value is null or undefined.
 *
 * @author Michael Ko
 * @version 1.0.1
 */
function asArray(value) {
  if (Array.isArray(value)) {
    return value;
  } else if (value != null) {
    return [value];
  }
  return [];
}
//# sourceMappingURL=asArray.cjs.map
