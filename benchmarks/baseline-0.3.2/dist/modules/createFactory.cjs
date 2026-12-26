"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.DEFAULT_VARIANT_NAME = exports.DEFAULT_MAP_PROPS = void 0;
exports.default = createFactory;
var _react = _interopRequireDefault(require("react"));
var _mergeProps = _interopRequireDefault(require("./internal/mergeProps.cjs"));
var _isComponentType = _interopRequireDefault(require("./internal/isComponentType.cjs"));
var _jsxRuntime = require("react/jsx-runtime");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _objectWithoutProperties(e, t) { if (null == e) return {}; var o, r, i = _objectWithoutPropertiesLoose(e, t); if (Object.getOwnPropertySymbols) { var n = Object.getOwnPropertySymbols(e); for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]); } return i; }
function _objectWithoutPropertiesLoose(r, e) { if (null == r) return {}; var t = {}; for (var n in r) if ({}.hasOwnProperty.call(r, n)) { if (-1 !== e.indexOf(n)) continue; t[n] = r[n]; } return t; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); } /**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */ // Merge caller-owned prop names without prototype-setter side effects.
const DEFAULT_VARIANT_NAME = exports.DEFAULT_VARIANT_NAME = 'default';
const DEFAULT_MAP_PROPS = (props, _ref) => {
  let variantProp = _ref.variantProp;
  const _ = props[variantProp],
    rest = _objectWithoutProperties(props, [variantProp].map(_toPropertyKey));
  return rest;
};

/**
 * Creates a factory function for generating React components based on a variant.
 *
 * @param {Object.<string, React.ElementType>} componentFactories - An object mapping variant names to factory functions that return React components.
 * @param {Object} [options={}] - Optional settings.
 * @param {string} [options.variantProp='variant'] - The prop name used to determine which variant component to render.
 * @param {string} [options.defaultVariant=DEFAULT_VARIANT_NAME] - The default variant to use if none is specified.
 * @param {function|null} [options.mapProps=DEFAULT_MAP_PROPS] - Function to map props before passing them to the component factory.
 *   - Signature: `(props, { variantProp, defaultVariant }) => newProps`.
 *   - By default, removes the variant prop.
 *   - If `null`, all props (including the variant prop) are passed through.
 * @param {'empty'|'default'|'throw'} [options.unknownVariant='empty'] - Missing/invalid variant policy.
 * @param {boolean} [options.forwardRef=false] - Forward refs to the selected type.
 * @returns {function} A React component that renders the appropriate variant component.
 *
 * @author Michael Ko
 * @version 1.3.0
 */
exports.DEFAULT_MAP_PROPS = DEFAULT_MAP_PROPS;
function createFactory(componentFactories) {
  let options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
  const _options$variantProp = options.variantProp,
    variantProp = _options$variantProp === void 0 ? 'variant' : _options$variantProp,
    _options$defaultVaria = options.defaultVariant,
    defaultVariant = _options$defaultVaria === void 0 ? DEFAULT_VARIANT_NAME : _options$defaultVaria,
    _options$mapProps = options.mapProps,
    mapProps = _options$mapProps === void 0 ? DEFAULT_MAP_PROPS : _options$mapProps,
    _options$unknownVaria = options.unknownVariant,
    unknownVariant = _options$unknownVaria === void 0 ? 'empty' : _options$unknownVaria,
    _options$forwardRef = options.forwardRef,
    forwardRef = _options$forwardRef === void 0 ? false : _options$forwardRef;
  // Invalid configuration fails at factory creation. Missing variants
  // retain the legacy empty behavior unless a stricter policy is selected.
  if (!componentFactories || typeof componentFactories !== 'object' || Array.isArray(componentFactories) || !['empty', 'default', 'throw'].includes(unknownVariant) || mapProps !== null && typeof mapProps !== 'function' || typeof forwardRef !== 'boolean') {
    throw new TypeError('Invalid createFactory registry, mapProps, unknownVariant, or forwardRef.');
  }
  const defaultProps = {
    [variantProp]: defaultVariant
  };
  const getVariant = key => Object.prototype.hasOwnProperty.call(componentFactories, key) ? componentFactories[key] : undefined;
  function Factory(props, ref) {
    const mergedProps = (0, _mergeProps.default)(defaultProps, props);
    const variant = mergedProps[variantProp];
    let ComponentFactory = getVariant(variant);
    if (!(0, _isComponentType.default)(ComponentFactory)) {
      if (unknownVariant === 'throw') {
        throw new RangeError(`Unknown or unsupported component variant: ${String(variant)}.`);
      }
      if (unknownVariant === 'default') ComponentFactory = getVariant(defaultVariant);
      if (!(0, _isComponentType.default)(ComponentFactory)) return undefined;
    }
    const mappedProps = mapProps ? mapProps(mergedProps, {
      variantProp,
      defaultVariant
    }) : mergedProps;
    // Let React render component boundaries, including memo/forwardRef/lazy.
    // An explicitly forwarded ref takes precedence over a mapper-generated ref.
    return forwardRef ? /*#__PURE__*/(0, _jsxRuntime.jsx)(ComponentFactory, {
      ...mappedProps,
      ref: ref
    }) : /*#__PURE__*/(0, _jsxRuntime.jsx)(ComponentFactory, {
      ...mappedProps
    });
  }
  const Wrapper = forwardRef ? /*#__PURE__*/_react.default.forwardRef(Factory) : Factory;
  Wrapper.displayName = 'Factory';
  return Wrapper;
}
//# sourceMappingURL=createFactory.cjs.map
