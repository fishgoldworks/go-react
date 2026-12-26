"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
exports.pickValidDomProps = pickValidDomProps;
var _isValidDomProp = _interopRequireDefault(require("./isValidDomProp.cjs"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

/**
 * Picks only the props that are considered valid DOM attributes
 * for a given HTML tag name.
 *
 * Behaviour:
 * - If `props` is `null` or `undefined`, it is returned as-is.
 * - If `tag` is **not** a string, an empty object is returned.
 * - If `tag` is a string (e.g. `"div"`, `"input"`), the props are filtered so that
 *   only keys recognised as valid DOM props for that tag are included.
 *
 * This utility is intended for low-level filtering of props before they are
 * spread onto a host DOM element. It helps prevent invalid attributes from
 * being passed to the DOM and avoids React warnings.
 *
 * @param {Object|null|undefined} props
 *   The full props object to filter.
 *
 * @param {string} tag
 *   The HTML tag name to validate against (e.g. `"div"`, `"input"`).
 *
 * @returns {Object|null|undefined}
 *   A new object containing only valid DOM props for the given `tag`,
 *   or the original `props` when it is `null`/`undefined`.
 *
 * @version 1.0.0
 * @author Michael Ko
 */
function pickValidDomProps(props, tag) {
  if (props == null) {
    return props;
  }
  if (typeof tag !== 'string') {
    return {};
  }
  const filtered = {};
  const keys = Object.keys(props);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if ((0, _isValidDomProp.default)(key, tag)) {
      filtered[key] = props[key];
    }
  }
  return filtered;
}
var _default = exports.default = pickValidDomProps;
//# sourceMappingURL=pickValidDomProps.cjs.map
