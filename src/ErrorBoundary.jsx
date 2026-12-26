import React from 'react';
import PropTypes from 'prop-types';
import EventComponent, { COMPONENT_EVENT_TYPES } from './EventComponent';

// Indexed comparison treats sparse slots as undefined, just like an
// explicitly supplied undefined key. Do not let Array.some skip sparse slots.
function resetKeysChanged(previous, next) {
  if (previous.length !== next.length) return true;
  for (let index = 0; index < previous.length; index++) {
    if (!Object.is(previous[index], next[index])) return true;
  }
  return false;
}

export const ERROR_BOUNDARY_EVENT_TYPES = Object.freeze({
  ...COMPONENT_EVENT_TYPES,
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
class ErrorBoundary extends EventComponent {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    // Switch to fallback UI
    return { hasError: true, error: error ?? null };
  }

  componentDidCatch(error, errorInfo) {
    const { onCatch } = this.props;

    this.notifyEvent(
      ERROR_BOUNDARY_EVENT_TYPES.CATCH,
      {
        cancelable: true,
        detail: { target: this, error, errorInfo }
      },
      onCatch
    );
  }

  // Key changes only retry an already-errored boundary. A failure first
  // captured on the key-changing render is not immediately retried in a loop.
  componentDidUpdate(prevProps, prevState, snapshot) {
    super.componentDidUpdate(prevProps, prevState, snapshot);
    const previous = prevProps.resetKeys ?? [];
    const next = this.props.resetKeys ?? [];
    if (this.state.hasError && prevState.hasError &&
        resetKeysChanged(previous, next)) {
      this.props.onReset?.({ reason: 'keys', previous: prevProps.resetKeys, next: this.props.resetKeys, error: this.state.error });
      this.setState({ hasError: false, error: null });
    }
  }

  reset = () => {
    if (!this.state.hasError) return;
    // Notify before retry so application-owned failure state can be cleared.
    // A throwing observer remains an ordinary error and does not silently reset.
    this.props.onReset?.({ reason: 'imperative', error: this.state.error });
    this.setState({ hasError: false, error: null });
  };

  render() {
    const { hasError, error } = this.state;
    const { children, fallback, FallbackComponent, resetKeys } = this.props;
    if (resetKeys != null && !Array.isArray(resetKeys)) {
      throw new TypeError('ErrorBoundary resetKeys must be an array or nullish.');
    }

    if (hasError) {
      // A real component boundary permits hooks in the fallback.
      if (FallbackComponent != null) return <FallbackComponent error={error} reset={this.reset} />;
      if (typeof fallback === 'function') {
        return fallback({ error, reset: this.reset });
      }
      return fallback ?? null;
    }

    return children;
  }
}

ErrorBoundary.propTypes = {
  ...EventComponent.propTypes,
  children: PropTypes.node.isRequired,
  fallback: PropTypes.oneOfType([PropTypes.node, PropTypes.func]),
  onCatch: PropTypes.func,
  FallbackComponent: PropTypes.elementType,
  resetKeys: PropTypes.array,
  onReset: PropTypes.func
};

export default ErrorBoundary;
