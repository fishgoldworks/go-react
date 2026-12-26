"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = exports.ERROR_BOUNDARY_EVENT_TYPES = void 0;
var _react = _interopRequireDefault(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
var _EventComponent = _interopRequireWildcard(require("./EventComponent.cjs"));
var _jsxRuntime = require("react/jsx-runtime");
function _interopRequireWildcard(e, t) { if ("function" == typeof WeakMap) var r = new WeakMap(), n = new WeakMap(); return (_interopRequireWildcard = function (e, t) { if (!t && e && e.__esModule) return e; var o, i, f = { __proto__: null, default: e }; if (null === e || "object" != typeof e && "function" != typeof e) return f; if (o = t ? n : r) { if (o.has(e)) return o.get(e); o.set(e, f); } for (const t in e) "default" !== t && {}.hasOwnProperty.call(e, t) && ((i = (o = Object.defineProperty) && Object.getOwnPropertyDescriptor(e, t)) && (i.get || i.set) ? o(f, t, i) : f[t] = e[t]); return f; })(e, t); }
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: !0, configurable: !0, writable: !0 }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); } // Indexed comparison treats sparse slots as undefined, just like an
// explicitly supplied undefined key. Do not let Array.some skip sparse slots.
function resetKeysChanged(previous, next) {
  if (previous.length !== next.length) return true;
  for (let index = 0; index < previous.length; index++) {
    if (!Object.is(previous[index], next[index])) return true;
  }
  return false;
}
const ERROR_BOUNDARY_EVENT_TYPES = exports.ERROR_BOUNDARY_EVENT_TYPES = Object.freeze({
  ..._EventComponent.COMPONENT_EVENT_TYPES,
  CATCH: 'catch'
});

/**
 * ErrorBoundary
 *
 * A lightweight React error boundary that renders a fallback UI when a **descendant**
 * throws during render/constructor/lifecycle. It also notifies an optional
 * `onCatch(evt, context)` callback for logging/telemetry.
 *
 * ✅ Catches errors thrown by descendants during:
 *    - render
 *    - constructors
 *    - lifecycle methods (incl. getSnapshotBeforeUpdate)
 *
 * ⛔ Does NOT catch errors thrown in:
 *    - event handlers (onClick, etc.)
 *    - async callbacks (setTimeout, promises, work resumed after await)
 *    - server-side rendering
 *
 * Synchronous throws while React runs descendant effect setup/cleanup can
 * reach the boundary. Later asynchronous failures from that effect cannot.
 *
 * Props:
 * - children: ReactNode (required)
 * - fallback?: ReactNode | (ctx: { error: Error|null, reset: () => void }) => ReactNode
 *      Static element (e.g., <Fallback/>) or a render function that receives the caught
 *      `error` and a `reset()` callback to clear the boundary.
 * - onCatch?: (evt: Event, context: unknown) => void
 *      Side-effects only (logging/telemetry). The first argument is a DOM-like CustomEvent
 *      whose `detail` is `{ target: this, error, errorInfo }`. This boundary handles the
 *      error by rendering the fallback; do not rethrow here.
 *
 * Behavior:
 * - When a descendant throws, the boundary sets error state and renders `fallback`.
 * - If `fallback` is a function, you can call `reset()` (from props) to retry rendering.
 *   Alternatively, remount the boundary (e.g., by changing a `key`) to reset.
 *
 * Usage:
 * <ErrorBoundary onCatch={(evt, context) => console.error(evt.detail.error, context)}
 *                fallback={<div>Something went wrong.</div>}>
 *   <App/>
 * </ErrorBoundary>
 *
 * With a retry button:
 * <ErrorBoundary
 *   fallback={({ error, reset }) => (
 *     <div role="alert">
 *       <h2>Oops</h2>
 *       <pre>{error?.message}</pre>
 *       <button onClick={reset}>Try again</button>
 *     </div>
 *   )}
 * >
 *   <Feature/>
 * </ErrorBoundary>
 *
 * @class
 * @extends EventComponent
 * @prop {React.Node} [children] - Children rendered until an error is caught.
 * @prop {(React.Node|Function)} [fallback] - Fallback rendered when an error is caught; either a static node or a function that returns one.
 * @prop {Function} [onMount] - A callback function invoked when the component is mounted.
 * @prop {Function} [onUnmount] - A callback function invoked when the component is about to be unmounted.
 * @prop {Function} [onUpdate] - A callback function invoked when the component is updated.
 * @prop {Function} [onCatch] - A callback invoked as `(event, context)`. Error data is available at `event.detail.error` and `event.detail.errorInfo`.
 *
 * @author Michael Ko
 * @version 1.0.0
 */
class ErrorBoundary extends _EventComponent.default {
  constructor(props) {
    super(props);
    _defineProperty(this, "reset", () => {
      var _this$props$onReset, _this$props;
      if (!this.state.hasError) return;
      // Notify before retry so application-owned failure state can be cleared.
      // A throwing observer remains an ordinary error and does not silently reset.
      (_this$props$onReset = (_this$props = this.props).onReset) === null || _this$props$onReset === void 0 || _this$props$onReset.call(_this$props, {
        reason: 'imperative',
        error: this.state.error
      });
      this.setState({
        hasError: false,
        error: null
      });
    });
    this.state = {
      hasError: false,
      error: null
    };
  }
  static getDerivedStateFromError(error) {
    // Switch to fallback UI
    return {
      hasError: true,
      error: error ?? null
    };
  }
  componentDidCatch(error, errorInfo) {
    const onCatch = this.props.onCatch;
    this.notifyEvent(ERROR_BOUNDARY_EVENT_TYPES.CATCH, {
      cancelable: true,
      detail: {
        target: this,
        error,
        errorInfo
      }
    }, onCatch);
  }

  // Key changes only retry an already-errored boundary. A failure first
  // captured on the key-changing render is not immediately retried in a loop.
  componentDidUpdate(prevProps, prevState, snapshot) {
    super.componentDidUpdate(prevProps, prevState, snapshot);
    const previous = prevProps.resetKeys ?? [];
    const next = this.props.resetKeys ?? [];
    if (this.state.hasError && prevState.hasError && resetKeysChanged(previous, next)) {
      var _this$props$onReset2, _this$props2;
      (_this$props$onReset2 = (_this$props2 = this.props).onReset) === null || _this$props$onReset2 === void 0 || _this$props$onReset2.call(_this$props2, {
        reason: 'keys',
        previous: prevProps.resetKeys,
        next: this.props.resetKeys,
        error: this.state.error
      });
      this.setState({
        hasError: false,
        error: null
      });
    }
  }
  render() {
    const _this$state = this.state,
      hasError = _this$state.hasError,
      error = _this$state.error;
    const _this$props3 = this.props,
      children = _this$props3.children,
      fallback = _this$props3.fallback,
      FallbackComponent = _this$props3.FallbackComponent,
      resetKeys = _this$props3.resetKeys;
    if (resetKeys != null && !Array.isArray(resetKeys)) {
      throw new TypeError('ErrorBoundary resetKeys must be an array or nullish.');
    }
    if (hasError) {
      // A real component boundary permits hooks in the fallback.
      if (FallbackComponent != null) return /*#__PURE__*/(0, _jsxRuntime.jsx)(FallbackComponent, {
        error: error,
        reset: this.reset
      });
      if (typeof fallback === 'function') {
        return fallback({
          error,
          reset: this.reset
        });
      }
      return fallback ?? null;
    }
    return children;
  }
}
ErrorBoundary.propTypes = {
  ..._EventComponent.default.propTypes,
  children: _propTypes.default.node.isRequired,
  fallback: _propTypes.default.oneOfType([_propTypes.default.node, _propTypes.default.func]),
  onCatch: _propTypes.default.func,
  FallbackComponent: _propTypes.default.elementType,
  resetKeys: _propTypes.default.array,
  onReset: _propTypes.default.func
};
var _default = exports.default = ErrorBoundary;
//# sourceMappingURL=ErrorBoundary.cjs.map
