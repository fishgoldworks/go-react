"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = withPersistence;
var _react = _interopRequireWildcard(require("react"));
var _getComponentName = _interopRequireDefault(require("./internal/getComponentName.cjs"));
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
 */ /**
 * Adds persistence through `load(storageKey)` and `save(storageKey, data)`.
 * Loaded props override caller props, preserving the original merge contract.
 *
 * @param {React.ComponentType} Component - Component to wrap.
 * @param {Object} [config] - Persistence configuration, fixed for this wrapper type.
 * @param {string|Function} [config.storageKey=Component.displayName || Component.name] - Key or (callerProps) => string.
 * @param {Function} [config.mapLoadedProps] - (data, callerProps, { storageKey }) => injected props.
 * @param {Function} [config.load] - Loads a props object, synchronously or asynchronously.
 * @param {Function} [config.save] - Saves data, synchronously or asynchronously.
 * @param {React.ReactNode} [config.placeholder=null] - Loading placeholder.
 * @param {boolean} [config.forwardRef=false] - Forward the ref to the wrapped component.
 * @param {string} [config.onUpdateProp='onUpdate'] - Injected save callback prop name.
 * @param {React.ReactNode|Function} [config.errorFallback=null] - Error UI,
 * or a hook-free `({ error, retry, storageKey }) => ReactNode` render callback.
 * @param {Function} [config.onError] - Receives `(error, { operation, storageKey })`.
 * Errors are also sent to the current logger's error method (warn as a fallback).
 *
 * A missing/failed loader enters an error state, not perpetual loading.
 * With no errorFallback, that state renders null; configure visible error UI in
 * applications. retry reloads the same key. The injected save callback resolves
 * true on success and false for missing/failed saves; it does not reject for a
 * storage failure. No automatic retries or write ordering are imposed.
 *
 * @returns {React.ComponentType} Persisted component.
 * @author Michael Ko
 * @version 1.0.2
 */
function withPersistence(Component) {
  let config = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
  const componentName = Component.displayName || Component.name;
  const _config$storageKey = config.storageKey,
    storageKey = _config$storageKey === void 0 ? componentName : _config$storageKey,
    save = config.save,
    load = config.load,
    _config$placeholder = config.placeholder,
    placeholder = _config$placeholder === void 0 ? null : _config$placeholder,
    _config$forwardRef = config.forwardRef,
    forwardRef = _config$forwardRef === void 0 ? false : _config$forwardRef,
    _config$onUpdateProp = config.onUpdateProp,
    onUpdateProp = _config$onUpdateProp === void 0 ? 'onUpdate' : _config$onUpdateProp,
    _config$errorFallback = config.errorFallback,
    errorFallback = _config$errorFallback === void 0 ? null : _config$errorFallback,
    onError = config.onError,
    mapLoadedProps = config.mapLoadedProps;
  if (mapLoadedProps != null && typeof mapLoadedProps !== 'function') {
    throw new TypeError('mapLoadedProps must be a function or nullish.');
  }

  // A stable inner component owns exactly one resource key. React unmounts
  // it on key changes, isolating data, retries, pending effects and editor state.
  // Saves retained by callers still close over their original resource key.
  function Resource(_ref) {
    let props = _ref.originalProps,
      forwardedRef = _ref.forwardedRef,
      storageKey = _ref.resourceKey;
    const ref = forwardRef ? forwardedRef : undefined;
    const _props$logger = props.logger,
      logger = _props$logger === void 0 ? console : _props$logger;
    // One state transition keeps status/data/error mutually consistent.
    const _useState = (0, _react.useState)({
        status: 'loading',
        data: null,
        error: null
      }),
      _useState2 = _slicedToArray(_useState, 2),
      state = _useState2[0],
      setState = _useState2[1];
    const _useState3 = (0, _react.useState)(0),
      _useState4 = _slicedToArray(_useState3, 2),
      attempt = _useState4[0],
      setAttempt = _useState4[1];
    const loggerRef = (0, _react.useRef)(logger);

    // Logger changes affect future reports, not the active load's identity.
    (0, _react.useEffect)(() => {
      loggerRef.current = logger;
    }, [logger]);
    const warn = (0, _react.useCallback)(message => {
      // Logging must not turn an already handled storage failure into a rejection.
      try {
        var _loggerRef$current, _loggerRef$current$wa;
        // Observe asynchronous logger failures as well as synchronous throws.
        Promise.resolve((_loggerRef$current = loggerRef.current) === null || _loggerRef$current === void 0 || (_loggerRef$current$wa = _loggerRef$current.warn) === null || _loggerRef$current$wa === void 0 ? void 0 : _loggerRef$current$wa.call(_loggerRef$current, message)).catch(() => {});
      } catch {/* Best-effort logging. */}
    }, []);
    const reportError = (0, _react.useCallback)((error, operation) => {
      const details = {
        operation,
        storageKey
      };
      const log = reportedError => {
        try {
          const currentLogger = loggerRef.current;
          const report = (currentLogger === null || currentLogger === void 0 ? void 0 : currentLogger.error) ?? (currentLogger === null || currentLogger === void 0 ? void 0 : currentLogger.warn);
          Promise.resolve(report === null || report === void 0 ? void 0 : report.call(currentLogger, `Persistence ${operation} failed for ${storageKey}.`, reportedError)).catch(() => {}); // Do not recursively report a failed log sink.
        } catch {/* A broken logger must not mask the storage error. */}
      };
      log(error);
      if (onError) {
        try {
          // Also observe an async error reporter's failure so neither a
          // throwing nor a rejecting observer creates an unhandled rejection.
          Promise.resolve(onError(error, details)).catch(log);
        } catch (reportingError) {
          log(reportingError);
        }
      }
    }, []);
    (0, _react.useEffect)(() => {
      // Each effect owns only its own completion. Cleanup invalidates stale
      // Strict Mode/retry/unmount results without changing the load(key) signature.
      // This ignores obsolete results; it does not cancel the underlying I/O.
      let active = true;
      setState({
        status: 'loading',
        data: null,
        error: null
      });
      async function loadData() {
        try {
          if (typeof load !== 'function') {
            const message = `Cannot load, load handler is not specified for ${componentName}, with storage key ${storageKey}.`;
            warn(message);
            throw new TypeError(message);
          }
          const data = await load(storageKey);
          if (active) setState({
            status: 'ready',
            data,
            error: null
          });
        } catch (error) {
          if (!active) return;
          setState({
            status: 'error',
            data: null,
            error
          });
          reportError(error, 'load');
        }
      }
      void loadData();
      return () => {
        active = false;
      };
      // Factory configuration is fixed; only an explicit retry starts a new load.
    }, [attempt, reportError, warn]);

    // A stable, immediately available callback catches save failures and
    // uses the latest committed logger without triggering a reload on prop changes.
    const handleUpdate = (0, _react.useCallback)(async data => {
      if (typeof save !== 'function') {
        warn(`Cannot save, save handler is not specified for ${componentName}, with storage key ${storageKey}.`);
        return false;
      }
      if (data == null) {
        warn(`No data to save: ${data}.`);
        return false;
      }
      try {
        await save(storageKey, data);
        return true;
      } catch (error) {
        reportError(error, 'save');
        return false;
      }
    }, [reportError, warn]);
    const retry = (0, _react.useCallback)(() => setAttempt(value => value + 1), []);
    if (state.status === 'loading') return placeholder;
    if (state.status === 'error') {
      return typeof errorFallback === 'function' ? errorFallback({
        error: state.error,
        retry,
        storageKey
      }) : errorFallback;
    }

    // Mapping is a render operation, not storage I/O. Exceptions propagate
    // to React boundaries; nullish output deliberately injects no loaded props.
    const loadedProps = mapLoadedProps ? mapLoadedProps(state.data, props, {
      storageKey
    }) : state.data;
    const componentProps = {
      ...props,
      ...loadedProps,
      [onUpdateProp]: handleUpdate
    };
    if (forwardRef) componentProps.ref = ref;
    return /*#__PURE__*/(0, _jsxRuntime.jsx)(Component, {
      ...componentProps
    });
  }
  function Persisted(props, forwardedRef) {
    // Resolve only from original caller props, never from persisted data.
    const resourceKey = typeof storageKey === 'function' ? storageKey(props) : storageKey;
    if (typeof storageKey === 'function' && typeof resourceKey !== 'string') {
      throw new TypeError('A persistence storageKey resolver must return a string.');
    }
    return /*#__PURE__*/(0, _jsxRuntime.jsx)(Resource, {
      resourceKey: resourceKey,
      originalProps: props,
      forwardedRef: forwardRef ? forwardedRef : undefined
    }, resourceKey);
  }
  const Wrapper = forwardRef ? /*#__PURE__*/_react.default.forwardRef(Persisted) : Persisted;
  Wrapper.displayName = `Persisted(${(0, _getComponentName.default)(Component)})`;
  return Wrapper;
}
//# sourceMappingURL=withPersistence.cjs.map
