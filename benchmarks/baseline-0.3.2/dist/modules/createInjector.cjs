"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createInjector;
var _react = _interopRequireWildcard(require("react"));
var _createSourceReader = _interopRequireDefault(require("./internal/createSourceReader.cjs"));
var _getComponentName = _interopRequireDefault(require("./internal/getComponentName.cjs"));
var _mergeProps = _interopRequireWildcard(require("./internal/mergeProps.cjs"));
var _jsxRuntime = require("react/jsx-runtime");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _slicedToArray(r, e) { return _arrayWithHoles(r) || _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _unsupportedIterableToArray(r, a) { if (r) { if ("string" == typeof r) return _arrayLikeToArray(r, a); var t = {}.toString.call(r).slice(8, -1); return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _iterableToArrayLimit(r, l) { var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (null != t) { var e, n, i, u, a = [], f = !0, o = !1; try { if (i = (t = t.call(r)).next, 0 === l) { if (Object(t) !== t) return; f = !1; } else for (; !(f = (e = i.call(t)).done) && (a.push(e.value), a.length !== l); f = !0); } catch (r) { o = !0, n = r; } finally { try { if (!f && null != t.return && (u = t.return(), Object(u) !== u)) return; } finally { if (o) throw n; } } return a; } }
function _arrayWithHoles(r) { if (Array.isArray(r)) return r; } /**
 * MIT License
 * Copyright (c) 2023 Michael Ko.
 */ // Merge caller-owned prop names without prototype-setter side effects.
const defaultGet = (obj, key) => {
  return obj === null || obj === void 0 ? void 0 : obj[key];
};

/**
 * @typedef {Object} InjectionContext
 * @property {any} dataSource - The source from which data is retrieved.
 * @property {Function} get - The function used to retrieve a value from the data source based on a key.
 * @property {Function} map - The function used to map retrieved values to props.
 * @property {(string[]|string)} keys - An array of string keys or a single string key used for retrieving values or the entire data source.
 * @property {Function} mapper - A function that maps the retrieved data to component props.
 * @property {React.ComponentType} Wrapper - The wrapping component created by `withInjectedProps`.
 * @property {React.ComponentType} Component - The component type that is being wrapped.
 * @property {Object} props - The original props passed to the wrapped component.
 * @property {React.Ref} ref - The forwarded ref for the component.
 * @property {Function} forceUpdate - A function to force the component to re-render.
 */

/**
 * Creates a function that produces higher-order components (HOCs) which inject values from a specified data source
 * (e.g., a React Context object or any other object) as additional props into a wrapped component.
 *
 * The returned `withInjectedProps` function supports flexible strategies for mapping values from the data source
 * to component props. Injected props can optionally override user-specified props, and the `ref` can be forwarded
 * to the wrapped component if needed.
 *
 * @param {Object} config - The injector configuration.
 *
 * @param {(React.Context|*)} [config.dataSource] - The data source from which values will be retrieved from.
 * @param {'auto'|'static'|'context'} [config.sourceType='auto'] - Explicit
 * source interpretation. Static mode can even inject a React context object itself.
 *
 * @param {Function} [config.get=defaultGet] - A function that retrieves a value from the data source based on a specified key. This function is used when an array of keys is provided to retrieve individual values.
 *
 * Function parameters:
 * 1. `dataSource` - The data source from which values are retrieved.
 * 2. `key` - A key used to retrieve a specific value from the data source.
 * 3. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.map] - A function used to map retrieved data from the data source to props that will be injected into the component.
 *
 * Function parameters:
 * 1. `values` - An object mapping each key from `keys` to its retrieved data.
 * 2. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.setup] - Runs on mount and source-identity
 * changes. May return a disposer. Props-only rerenders do not rerun setup.
 *
 * Function parameters:
 * 1. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.cleanup] - Runs after the optional disposer on
 * source replacement/unmount, using the same snapshot that was passed to setup.
 *
 * Function parameters:
 * 1. `injectionContext` - {@link InjectionContext}
 *
 * @param {(boolean|Object)} [config.overrideUserProps=false] - Whether injected props should override user-specified props. If an object is passed, it specifies the behaviour for each individual property.
 *
 * @param {boolean} [config.forwardRef=false] - Whether to forward the `ref` to the wrapped component.
 *
 * @returns {Function} The `withInjectedProps` function, which returns a higher-order component that injects props into the wrapped component based on the configured data source and mapping logic.
 *
 * @example
 * // Using an object as the data source
 * const data = { a: 1, b: 2 };
 *
 * const inject = createInjector({
 *   dataSource: data,
 *   overrideUserProps: true // injected props will override user-specified props
 * });
 *
 * function MyComponent({ a, b }) {
 *   return <div>{a}: {b}</div>;
 * }
 *
 * // Injects the 'a' and 'b' properties into MyComponent.
 * const MyComponentInjected = inject(MyComponent, ['a', 'b']);
 *
 * // Since overrideUserProps is true, the injected 'a' prop will override the user-specified 'a' prop.
 * // Result: <MyComponent a={1} b={2} />
 * const App = () => (
 *   <MyComponentInjected a={3} />
 * )
 *
 * @author Michael Ko
 * @version 1.5.1
 */
function createInjector() {
  let config = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
  const dataSource = config.dataSource,
    _config$sourceType = config.sourceType,
    sourceType = _config$sourceType === void 0 ? 'auto' : _config$sourceType,
    _config$get = config.get,
    get = _config$get === void 0 ? defaultGet : _config$get,
    map = config.map,
    _config$overrideUserP = config.overrideUserProps,
    overrideUserProps = _config$overrideUserP === void 0 ? false : _config$overrideUserP,
    _config$forwardRef = config.forwardRef,
    forwardRef = _config$forwardRef === void 0 ? false : _config$forwardRef,
    setup = config.setup,
    cleanup = config.cleanup;
  // Only actual contexts reach useContext; falsy static values stay intact.
  const useSource = (0, _createSourceReader.default)(dataSource, sourceType);

  /**
   * Creates a higher-order component (HOC) that injects additional props mapped using the provided mapper, into the specified component.
   *
   * @param {React.ComponentType} Component - The component to inject the props into.
   * @param {(string[]|string)} keys - An array selects source keys; a string
   * names the destination prop for the entire source (unless a mapper is supplied).
   * @param {Function} [mapper] - The mapper function used to transform the retrieved data into props that will be injected into the component.
   *  - If `keys` is an array, the function receives an object where each key-value pair corresponds to the retrieved data for each key specified in `keys`. The mapper should return an object that maps these values to new prop names as needed.
   *  - If `keys` is a single string, the function receives the entire data source
   *    as its first parameter and returns the final prop mapping (unchanged contract).
   *  - If the mapper function is not specified, the retrieved data is directly injected as props into the component, with the key names as prop names when `keys` is an array, or the single key as the injected prop name if `keys` is a string.
   * @param {*} [options] - An optional parameter which can be used to add additional behaviours.
   *
   * @returns {Function} The higher-order component that renders the specified component with the injected props.
   *
   * @example - Injecting a value from a React Context.
   * // Assuming we have already defined a React Context called MyContext.
   * const injectProps = createInjector({ dataSource: MyContext });
   *
   * // Injects the value from the MyContext.
   * // Result: <MyComponent data={{ a: 1, b: 2 }} />
   * const MyComponentInjected = injectProps(MyComponent, 'data');
   *
   * <MyContext.Provider value={{ a: 1, b: 2 }}>
   *   <MyComponentInjected />
   * </MyContext.Provider>
   *
   * @example - Injecting specific properties from the data source.
   * const injectProps = createInjector({ dataSource: { a: 1, b: 2 } });
   *
   * // Injects the 'a' and 'b' properties from the data source.
   * // Result: <MyComponent a={1} b={2} />
   * const MyComponentInjected = injectProps(MyComponent, ['a', 'b']);
   *
   * @example - Mapping retrieved values using a custom mapper function.
   * const injectProps = createInjector({ dataSource: { a: 1, b: 2} });
   *
   * // Maps the 'a' and 'b' values from the data source, and an additional prop.
   * // Result: <MyComponent foo={1} bar={2} chu={3} />
   * const MyComponentInjected = injectProps(MyComponent, ['a', 'b'], ({ a, b }) => {
   *   return {
   *     foo: a,
   *     bar: b,
   *     chu: 3
   *   };
   * });
   *
   */
  function withInjectedProps(Component, keys, mapper, options) {
    // Add an explicit object overload; legacy positional calls retain
    // their exact interpretation and global-map precedence. Normalize once, not
    // during render, and keep application metadata separate from wrapper options.
    let wrapperOverride = overrideUserProps;
    let wrapperForwardRef = forwardRef;
    if (keys !== null && typeof keys === 'object' && !Array.isArray(keys)) {
      if (mapper !== undefined || options !== undefined) {
        throw new TypeError('Do not combine injector object configuration with positional arguments.');
      }
      const settings = {
        ...keys
      };
      const hasSelect = Object.prototype.hasOwnProperty.call(settings, 'select');
      const hasAs = Object.prototype.hasOwnProperty.call(settings, 'as');
      // Validate the exact captured selection. Array.some skips holes,
      // which would otherwise become undefined keys when the array is spread.
      const selectedKeys = hasSelect && Array.isArray(settings.select) ? [...settings.select] : undefined;
      const allowed = ['select', 'as', 'map', 'overrideUserProps', 'forwardRef', 'metadata'];
      if (Object.keys(settings).some(key => !allowed.includes(key)) || hasSelect && hasAs || hasSelect && (!selectedKeys || selectedKeys.some(key => typeof key !== 'string')) || hasAs && typeof settings.as !== 'string' || settings.map != null && typeof settings.map !== 'function' || settings.forwardRef !== undefined && typeof settings.forwardRef !== 'boolean' || settings.overrideUserProps !== undefined && typeof settings.overrideUserProps !== 'boolean' && !(settings.overrideUserProps !== null && typeof settings.overrideUserProps === 'object')) {
        throw new TypeError('Invalid injector configuration: use select OR as, map, overrideUserProps, forwardRef, and metadata.');
      }
      keys = hasSelect ? selectedKeys : settings.as;
      mapper = settings.map;
      options = settings.metadata;
      wrapperOverride = settings.overrideUserProps ?? overrideUserProps;
      wrapperForwardRef = settings.forwardRef ?? forwardRef;
    }
    function InjectedComponent(props, ref) {
      const _useState = (0, _react.useState)(0),
        _useState2 = _slicedToArray(_useState, 2),
        _ = _useState2[0],
        setUpdateCounter = _useState2[1];
      // Keep subscription callback identity stable across renders.
      const forceUpdate = (0, _react.useCallback)(() => setUpdateCounter(val => val + 1), []);
      const resolvedDataSource = useSource();
      const injectionContext = {
        dataSource: resolvedDataSource,
        get,
        map,
        keys,
        mapper,
        options,
        // Expose the returned public component in every callback, not
        // the internal render function used only when forwardRef is enabled.
        Wrapper,
        Component,
        props,
        ref,
        forceUpdate
      };
      (0, _react.useEffect)(() => {
        // Setup owns this exact source snapshot, including under Strict Mode.
        const dispose = setup === null || setup === void 0 ? void 0 : setup(injectionContext);
        return () => {
          try {
            if (typeof dispose === 'function') dispose();
          } finally {
            cleanup === null || cleanup === void 0 || cleanup(injectionContext);
          }
        };
        // Source changes resubscribe; ordinary prop changes keep the current setup.
      }, [resolvedDataSource]);
      let retrievedValues;
      if (typeof keys === 'string') {
        retrievedValues = resolvedDataSource;
      } else if (Array.isArray(keys)) {
        retrievedValues = {};
        for (let i = 0; i < keys.length; i++) {
          const key = keys[i];
          // Selected keys are own data, never prototype assignments.
          (0, _mergeProps.setOwnProp)(retrievedValues, key, get(resolvedDataSource, key, injectionContext));
        }
      }
      let mappedValues;
      if (map) {
        mappedValues = map(retrievedValues, injectionContext);
      } else if (typeof mapper === 'function') {
        mappedValues = mapper(retrievedValues, injectionContext);
      } else {
        // A string is the destination prop name, not permission to spread
        // the whole source. Custom map/mapper inputs remain unchanged.
        mappedValues = typeof keys === 'string' ? {
          [keys]: retrievedValues
        } : retrievedValues;
      }

      // A mapper can deliberately opt out of injection with null/undefined.
      mappedValues = mappedValues ?? {};
      let finalProps;

      // Null-prototype and cross-realm policy dictionaries are objects too.
      if (wrapperOverride !== null && typeof wrapperOverride === 'object') {
        const mappedKeys = Object.keys(mappedValues);
        const defaultProps = {};
        const forcedProps = {};
        for (let i = 0; i < mappedKeys.length; i++) {
          const key = mappedKeys[i];
          if (Object.prototype.hasOwnProperty.call(wrapperOverride, key) && wrapperOverride[key]) {
            (0, _mergeProps.setOwnProp)(forcedProps, key, mappedValues[key]);
          } else {
            (0, _mergeProps.setOwnProp)(defaultProps, key, mappedValues[key]);
          }
        }
        finalProps = (0, _mergeProps.default)(defaultProps, props, forcedProps);
      } else if (wrapperOverride) {
        finalProps = (0, _mergeProps.default)(props, mappedValues);
      } else {
        finalProps = (0, _mergeProps.default)(mappedValues, props);
      }

      // Forward the ref if necessary
      if (ref != null && wrapperForwardRef) {
        if (!finalProps) {
          finalProps = {
            ...props
          };
        }
        finalProps.ref = ref;
      }
      return /*#__PURE__*/(0, _jsxRuntime.jsx)(Component, {
        ...finalProps
      });
    }
    const Wrapper = wrapperForwardRef ? /*#__PURE__*/_react.default.forwardRef(InjectedComponent) : InjectedComponent;
    Wrapper.displayName = `Injected(${(0, _getComponentName.default)(Component)})`;
    return Wrapper;
  }
  return withInjectedProps;
}
//# sourceMappingURL=createInjector.cjs.map
