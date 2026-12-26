"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createEnhancer;
exports.defaultLookup = exports.defaultFormatProps = exports.defaultFormatOutput = exports.defaultFormatChildren = void 0;
var _react = _interopRequireWildcard(require("react"));
var _createSourceReader = _interopRequireDefault(require("./internal/createSourceReader.cjs"));
var _getComponentName = _interopRequireDefault(require("./internal/getComponentName.cjs"));
var _goFns = require("go-fns");
var _mergeProps = _interopRequireDefault(require("./internal/mergeProps.cjs"));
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
 * Copyright (c) 2025 Michael Ko.
 */ // Keep the merge contract without prototype-setter side effects.
/**
 * Default function to look up an enhancement by key from a context object.
 *
 * This function assumes the context is a plain object and retrieves the value
 * associated with the given key. If the context is null or the key is not found,
 * it returns `undefined`.
 *
 * @param {Object} context - The context object that contains enhancement mappings.
 * @param {string} key - The key used to retrieve the corresponding enhancement.
 * @returns {*} The enhancement associated with the key, or `undefined` if not found.
 */
const defaultLookup = (context, key) => {
  // Registry selection is own-key only; inherited methods are not enhancements.
  return context != null && Object.prototype.hasOwnProperty.call(context, key) ? context[key] : undefined;
};

/**
 * Default function to format props before passing them to the enhanced component.
 *
 * This function applies default and forced props from both the `options` and the `enhancement`.
 *
 * The merge order follows this precedence (from lowest to highest priority):
 * 1. `options.defaultProps`
 * 2. `enhancement.defaultProps`
 * 3. `props`
 * 4. `enhancement.forcedProps`
 * 5. `options.forcedProps`
 *
 * Each prop source can be an object or a function. If it's a function, it's called with the props and enhancement context to get the result.
 *
 * @param {Object} props - The props originally passed to the component.
 * @param {EnhancementContext} enhancementContext - The context for the enhancement process.
 * @returns {Object} The final merged props to apply to the component.
 */
exports.defaultLookup = defaultLookup;
const defaultFormatProps = (props, enhancementContext) => {
  const enhancement = enhancementContext.enhancement,
    options = enhancementContext.options;
  const stack = [];
  if (options !== null && options !== void 0 && options.defaultProps) {
    stack.push((0, _goFns.result)(options.defaultProps, props, enhancementContext));
  }
  if (enhancement !== null && enhancement !== void 0 && enhancement.defaultProps) {
    stack.push((0, _goFns.result)(enhancement.defaultProps, props, enhancementContext));
  }
  stack.push(props);
  if (enhancement !== null && enhancement !== void 0 && enhancement.forcedProps) {
    stack.push((0, _goFns.result)(enhancement.forcedProps, props, enhancementContext));
  }
  if (options !== null && options !== void 0 && options.forcedProps) {
    stack.push((0, _goFns.result)(options.forcedProps, props, enhancementContext));
  }

  // If there's only one entry (just user props), return as-is
  return stack.length === 1 ? props : (0, _mergeProps.default)(...stack);
};

/**
 * Default function to format the children of a component.
 *
 * This function conditionally injects props into valid React element children
 * only when `defaultChildProps` or `forcedChildProps` are defined in either
 * `options` or `enhancement`. If no such props exist, it returns the original
 * children unchanged, avoiding unnecessary re-renders.
 *
 * When enhancements are present, it merges props from the following sources,
 * in the order of increasing precedence:
 *
 * 1. `options.defaultChildProps`
 * 2. `enhancement.defaultChildProps`
 * 3. `child.props`
 * 4. `enhancement.forcedChildProps`
 * 5. `options.forcedChildProps`
 *
 * Each of these values can be an object or a function. If a function, it will be
 * called with the child's original props and the enhancement context to compute the result.
 *
 * Clone elements without changing their existing keys. Nested arrays keep
 * their structure; fragments and non-element children are left unchanged. List
 * keys remain the caller's responsibility, including when enhancements are off.
 *
 * @param {*} children - The original children passed to the component.
 * @param {EnhancementContext} enhancementContext - The context for the enhancement process.
 * @returns {*} The enhanced children with props injected, or the original children if no enhancements apply.
 */
exports.defaultFormatProps = defaultFormatProps;
const defaultFormatChildren = (children, enhancementContext) => {
  const enhancement = enhancementContext.enhancement,
    options = enhancementContext.options;
  const hasEnhancements = (options === null || options === void 0 ? void 0 : options.defaultChildProps) || (options === null || options === void 0 ? void 0 : options.forcedChildProps) || (enhancement === null || enhancement === void 0 ? void 0 : enhancement.defaultChildProps) || (enhancement === null || enhancement === void 0 ? void 0 : enhancement.forcedChildProps);
  if (!hasEnhancements) {
    return children;
  }
  const buildInjectedProps = childProps => {
    const stack = [];
    if (options !== null && options !== void 0 && options.defaultChildProps) {
      stack.push((0, _goFns.result)(options.defaultChildProps, childProps, enhancementContext));
    }
    if (enhancement !== null && enhancement !== void 0 && enhancement.defaultChildProps) {
      stack.push((0, _goFns.result)(enhancement.defaultChildProps, childProps, enhancementContext));
    }
    stack.push(childProps);
    if (enhancement !== null && enhancement !== void 0 && enhancement.forcedChildProps) {
      stack.push((0, _goFns.result)(enhancement.forcedChildProps, childProps, enhancementContext));
    }
    if (options !== null && options !== void 0 && options.forcedChildProps) {
      stack.push((0, _goFns.result)(options.forcedChildProps, childProps, enhancementContext));
    }
    return stack.length === 1 ? childProps : (0, _mergeProps.default)(...stack);
  };
  const injectPropsToElement = child => {
    // Keep array boundaries and keys identical across enhancement toggles
    // so adding an ordinary prop cannot discard an input's local state.
    if (Array.isArray(child)) return child.map(injectPropsToElement);
    if (! /*#__PURE__*/_react.default.isValidElement(child) || child.type === _react.default.Fragment) return child;
    const injectedProps = {
      ...buildInjectedProps(child.props)
    };
    // Omit key entirely: passing key:null would create the string "null".
    // A forcedChildProps key must not silently change the original identity either.
    delete injectedProps.key;
    return /*#__PURE__*/_react.default.cloneElement(child, injectedProps);
  };
  return injectPropsToElement(children);
};

/**
 * Default function to optionally format the rendered output.
 *
 * If the `options.decorate` function is provided, it will be called with the
 * rendered output and the full enhancement context.
 *
 * This allows you to wrap, inject, or otherwise adjust the final JSX output before
 * it is returned from the enhancer.
 *
 * @param {React.ReactNode} rendered - The rendered output from the component or enhancement function.
 * @param {EnhancementContext} enhancementContext - The context for the enhancement process.
 * @returns {React.ReactNode} The final rendered output (possibly formatted).
 */
exports.defaultFormatChildren = defaultFormatChildren;
const defaultFormatOutput = (rendered, enhancementContext) => {
  const enhancement = enhancementContext.enhancement,
    options = enhancementContext.options,
    Component = enhancementContext.Component,
    ref = enhancementContext.ref;
  let output = rendered;

  // Honour the documented (Component, props, context) render callback.
  // This is a hook-free rendering callback, NOT a React component or HOC factory.
  // Render hook-using logic via <Child /> inside it. A custom formatOutput retains
  // full control and does not automatically invoke function enhancements.
  if (typeof enhancement === 'function') {
    const props = ref !== undefined ? {
      ...rendered.props,
      ref
    } : rendered.props;
    output = enhancement(Component, props, enhancementContext);
  }
  return options !== null && options !== void 0 && options.decorate ? options.decorate(output, enhancementContext) : output;
};

/**
 * @typedef {Object} EnhancementContext
 * @property {*} context - The source used to look up enhancements.
 * @property {Function} lookup - The function used to resolve an enhancement.
 * @property {Function} formatProps - The function used to format the props.
 * @property {Function} formatChildren - The function used to format the children.
 * @property {Function} formatOutput - The function used to format the rendered component.
 * @property {*} key - The enhancement key used for lookup.
 * @property {*} enhancement - The resolved enhancement.
 * @property {*} options - The enhancement options passed in.
 * @property {React.ComponentType} Wrapper - The wrapping component created by `withEnhancement`.
 * @property {React.ComponentType} Component - The component type that is being wrapped.
 * @property {Object} props - The original props passed to the wrapped component (before formatting).
 * @property {React.Ref} ref - The forwarded ref for the component.
 * @property {Function} forceUpdate - A function that forces the component to re-render.
 */

/**
 * Creates a function that produces higher-order components (HOCs) with optional logic
 * such as default props, forced props, decoration, behaviour injection, and lifecycle hooks.
 *
 * This function is designed to be flexible and composable. It supports enhancements that are:
 * - Provided directly as a hook-free render callback (Component, props, context)
 * - Looked up dynamically from a context using a key
 * - Combined with options like `defaultProps` and `forcedProps` for prop injection
 *
 * @param {Object} config - The enhancer configuration.
 * @param {React.Context|Object} [config.context] - The source used to lookup enhancements.
 * @param {'auto'|'static'|'context'} [config.sourceType='auto'] - Explicit
 * source interpretation; auto retains React 18/19 context detection.
 *
 * @param {Function} [config.lookup=defaultLookup] - A function used to retrieve an enhancement from the context based on a given key.
 *
 * Function parameters:
 * 1. `context` - The source object from which enhancements are retrieved.
 * 2. `key` - A key used to retrieve a specific enhancement from the source.
 * 3. `enhancementContext` - {@link EnhancementContext}
 *
 * @param {Function} [config.formatProps=defaultFormatProps] - A function used to format the props.
 *
 * Function parameters:
 * 1. `props` - The props initially provided to the component.
 * 2. `enhancementContext` - {@link EnhancementContext}
 * Enhancement/options are fields of the second argument, not extra arguments.
 *
 * @param {Function} [config.formatChildren=defaultFormatChildren] - A function used to format the children of the component.
 *
 * Function parameters:
 * 1. `children` - The children provided to the component.
 * 2. `enhancementContext` - {@link EnhancementContext}
 * Enhancement/options are fields of the second argument, not extra arguments.
 *
 * @param {Function} [config.formatOutput=defaultFormatOutput] - A function used to format the rendered component.
 * Function parameters:
 * 1. `rendered` - The rendered component.
 * 2. `enhancementContext` - {@link EnhancementContext}
 * The runtime formatter signature is `(rendered, enhancementContext)`.
 *
 * @param {Function} [config.setup] - Runs on mount and source-identity
 * changes. May return a disposer. Props-only rerenders do not rerun setup.
 *
 * Function parameters:
 * 1. `enhancementContext` - {@link EnhancementContext}
 *
 * @param {Function} [config.cleanup] - Runs after the optional disposer on
 * source replacement/unmount, with the same context snapshot used for setup.
 *
 * Function parameters:
 * 1. `enhancementContext` - {@link EnhancementContext}
 *
 * @param {boolean} [config.forwardRef=false] - Whether to forward the `ref` to the wrapped component.
 *
 * @returns {Function} The `withEnhancement` function, which returns a higher-order component that applies an enhancement to the given component.
 *
 * @example <caption>Creating a simple enhancer</caption>
 * // Create an enhancer using a context-based registry
 * const withEnhancement = createEnhancer({ context: MyEnhancerContext });
 *
 * // Lookup enhancer by key
 * const EnhancedButton = withEnhancement(Button, 'primary');
 *
 * @example <caption>Using a custom lookup function</caption>
 * const registry = new Map();

 * registry.set('highlight', (Component, props) => (
 *   <Component {...props} style={{ backgroundColor: 'yellow' }} />
 * ));

 * const withEnhancer = createEnhancer({
 *   context: registry,
 *   lookup: (map, key) => map.get(key)
 * });

 * const Highlighted = withEnhancer(Box, 'highlight');

 * <Highlighted>Important</Highlighted>
 *
 * @example <caption>Providing default and forced props</caption>
 * // Enhance with default and forced props using the default `formatProps`
 * const EnhancedLink = withEnhancement(Link, 'unstyled', {
 *   defaultProps: { target: '_blank' },
 *   forcedProps: { rel: 'noopener noreferrer' }
 * });
 *
 * @example <caption>Customising props with formatProps</caption>
 * // Ensures `value` is always a string, useful for controlled text inputs.
 * const withStringValue = createEnhancer({
 *   formatProps: (props) => ({
 *     ...props,
 *     value: props.value != null ? String(props.value) : ''
 *   })
 * });

 * const TextInput = withStringValue(Input);

 * // Usage
 * <TextInput value={123} />   // Internally coerced to "123"
 *
 * @example <caption>Customising children with formatChildren</caption>
 * // Resolves the children if it's a function, otherwise returns it as-is.
 * const withDynamicChildren = createEnhancer({
 *   formatChildren: (children, { context, props }) => {
 *     if (typeof children === 'function' && !props.rawChildren) {
 *       return children(context);
 *     }
 *     return children;
 *   }
 * });
 *
 * const DynamicGreeting = withDynamicChildren(GreetingComponent);
 *
 * // Usage
 * <DynamicGreeting>
 *   {(ctx) => `Hello, ${ctx.userName}!`}
 * </DynamicGreeting>
 *
 * // If `props.rawChildren` is true, the function is passed as-is without being called.
 *
 * @example <caption>Decorating the rendered output</caption>
 * const withContainer = createEnhancer({
 *   formatOutput: (output) => <div className="container">{output}</div>
 * });
 * const FramedButton = withContainer(Button);
 *
 * @example <caption>Using setup and cleanup hooks</caption>
 * // Logs user interactions with enhanced components to an analytics service
 * const withAnalytics = createEnhancer({
 *   setup: ({ Component, props }) => {
 *     analytics.trackComponentMounted(Component.name, props.id);
 *   },
 *   cleanup: ({ Component, props }) => {
 *     analytics.trackComponentUnmounted(Component.name, props.id);
 *   }
 * });
 *
 * const TrackedButton = withAnalytics(Button);
 * <TrackedButton id="submit-button" />;
 *
 * @author Michael Ko
 * @version 1.1.0
 */
exports.defaultFormatOutput = defaultFormatOutput;
function createEnhancer() {
  let config = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
  const context = config.context,
    _config$sourceType = config.sourceType,
    sourceType = _config$sourceType === void 0 ? 'auto' : _config$sourceType,
    _config$lookup = config.lookup,
    lookup = _config$lookup === void 0 ? defaultLookup : _config$lookup,
    _config$formatProps = config.formatProps,
    formatProps = _config$formatProps === void 0 ? defaultFormatProps : _config$formatProps,
    _config$formatChildre = config.formatChildren,
    formatChildren = _config$formatChildre === void 0 ? defaultFormatChildren : _config$formatChildre,
    _config$formatOutput = config.formatOutput,
    formatOutput = _config$formatOutput === void 0 ? defaultFormatOutput : _config$formatOutput,
    setup = config.setup,
    cleanup = config.cleanup,
    _config$forwardRef = config.forwardRef,
    forwardRef = _config$forwardRef === void 0 ? false : _config$forwardRef;
  // Choose a valid context/static reader once for this factory.
  const useSource = (0, _createSourceReader.default)(context, sourceType);

  /**
   * Enhances a component by applying an enhancement function or by looking one up from the configured context.
   *
   * This function is returned by `createEnhancer()` and is used to wrap a component with additional behaviour,
   * injected props, or visual decorators. The enhancement can be a direct function, a key used to look up
   * an enhancement from the context or registry, or any other resolvable form based on the `lookup` function.
   *
   * @param {React.ComponentType} Component - The component to be enhanced.
   *
   * @param {(string|*)} key - The enhancement to apply, if lookup is provided, it will be used to lookup the enhancement.
   *
   * @param {Object} [options] - Optional configuration to control how props are passed to the component.
   * Supported options may include:
   * - `defaultProps`: props to apply only if not already provided
   * - `forcedProps`: props that always override user-provided ones
   *
   * @returns {React.ComponentType} A new component that applies the enhancement logic when rendered.
   *
   * @example
   * const withEnhancement = createEnhancer({ context: EnhancerContext });
   *
   * // Lookup an enhancer by key from context
   * const EnhancedComponent = withEnhancement(MyComponent, 'highlight');
   *
   * @example
   * // Inject default and forced props using the `options` parameter
   * const Enhanced = withEnhancement(MyComponent, 'formEnhancer', {
   *   defaultProps: { variant: 'outlined' },
   *   forcedProps: { size: 'lg' }
   * });
   */
  return function withEnhancement(Component, key, options) {
    function EnhancedComponent(props, forwardedRef) {
      const ref = forwardRef ? forwardedRef : undefined;
      const _useState = (0, _react.useState)(0),
        _useState2 = _slicedToArray(_useState, 2),
        _ = _useState2[0],
        setUpdateCounter = _useState2[1];
      // A stable callback can be reliably subscribed/unsubscribed.
      const forceUpdate = (0, _react.useCallback)(() => setUpdateCounter(val => val + 1), []);
      const resolvedContext = useSource();
      let hasResolvedEnhancement = false;
      let resolvedEnhancement;
      const enhancementContext = {
        context: resolvedContext,
        lookup,
        formatProps,
        formatChildren,
        formatOutput,
        key,
        /**
         * Lazily resolves the enhancement using the key and lookup function.
         * Returns the key itself if no lookup is provided.
         */
        get enhancement() {
          // Resolve once per render for consistent prop/child/output passes.
          // Custom lookup functions still receive their original key unchanged.
          if (!hasResolvedEnhancement) {
            resolvedEnhancement = !lookup || lookup === defaultLookup && typeof key === 'function' ? key : lookup(resolvedContext, key, enhancementContext);
            hasResolvedEnhancement = true;
          }
          return resolvedEnhancement;
        },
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
        // Pair each setup with its own source/context snapshot. A new
        // registry must release the old subscription before installing the new.
        const dispose = setup === null || setup === void 0 ? void 0 : setup(enhancementContext);
        return () => {
          try {
            if (typeof dispose === 'function') dispose();
          } finally {
            cleanup === null || cleanup === void 0 || cleanup(enhancementContext);
          }
        };
        // Intentionally source-scoped, not props-scoped: setup is not an update hook.
      }, [resolvedContext]);
      let resolvedProps = formatProps ? formatProps(props, enhancementContext) : props;
      if (formatChildren) {
        resolvedProps = {
          ...resolvedProps,
          // pass the original children, not the one from formatProps.
          children: formatChildren(props.children, enhancementContext)
        };
      }
      let output = forwardRef ? /*#__PURE__*/(0, _jsxRuntime.jsx)(Component, {
        ...resolvedProps,
        ref: ref
      }) : /*#__PURE__*/(0, _jsxRuntime.jsx)(Component, {
        ...resolvedProps
      });
      if (formatOutput != null) {
        output = formatOutput(output, enhancementContext);
      }
      return output;
    }

    // Preserve useful names in React DevTools without exposing a naming utility.
    const Wrapper = forwardRef ? /*#__PURE__*/_react.default.forwardRef(EnhancedComponent) : EnhancedComponent;
    Wrapper.displayName = `Enhanced(${(0, _getComponentName.default)(Component)})`;
    return Wrapper;
  };
}
//# sourceMappingURL=createEnhancer.cjs.map
