/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import withoutCallerRef from './internal/withoutCallerRef';
import getComponentName from './internal/getComponentName';

function validateStorageKey(key) {
  if (typeof key !== 'string' || !key.trim()) {
    throw new TypeError('withPersistence requires a nonblank string storageKey or a resolver returning one.');
  }
  return key;
}

/**
 * Adds persistence through `load(storageKey)` and `save(storageKey, data)`.
 * Loaded props override caller props, preserving the original merge contract.
 *
 * @param {React.ComponentType} Component - Component to wrap.
 * @param {Object} config - Persistence configuration, fixed for this wrapper type.
 * @param {string|Function} config.storageKey - A nonblank string or (callerProps) => nonblank string.
 * @param {Function} [config.mapLoadedProps] - (data, callerProps, { storageKey }) => injected props.
 * @param {Function} [config.load] - Loads a props object, synchronously or asynchronously.
 * @param {Function} [config.save] - Saves data, synchronously or asynchronously.
 * @param {React.ReactNode} [config.placeholder=null] - Loading placeholder.
 * @param {boolean} [config.forwardRef=false] - Forward the ref to the wrapped component.
 * @param {string} [config.onSaveProp='onSave'] - Injected save callback prop name.
 * @param {string} [config.onUpdateProp] - Deprecated alias for onSaveProp.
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
export default function withPersistence(Component, config = {}) {
  const componentName = getComponentName(Component);
  const {
    storageKey,
    save,
    load,
    placeholder = null,
    forwardRef = false,
    onUpdateProp,
    onSaveProp = onUpdateProp === undefined ? 'onSave' : onUpdateProp,
    errorFallback = null,
    onError,
    mapLoadedProps
  } = config;
  if (typeof storageKey !== 'function') validateStorageKey(storageKey);
  if (onUpdateProp !== undefined && onSaveProp !== onUpdateProp) {
    throw new TypeError('onSaveProp and the deprecated onUpdateProp must agree when both are supplied.');
  }
  if (typeof onSaveProp !== 'string' || !onSaveProp.trim() || onSaveProp === 'key' || onSaveProp === 'ref') {
    throw new TypeError('onSaveProp must name a nonblank component prop other than key or ref.');
  }
  if (typeof forwardRef !== 'boolean') throw new TypeError('forwardRef must be a boolean.');
  if (mapLoadedProps != null && typeof mapLoadedProps !== 'function') {
    throw new TypeError('mapLoadedProps must be a function or nullish.');
  }

  // A stable inner component owns exactly one resource key. React unmounts
  // it on key changes, isolating data, retries, pending effects and editor state.
  // Saves retained by callers still close over their original resource key.
  function Resource({ originalProps: props, forwardedRef, resourceKey: storageKey }) {
    const { logger = console } = props;
    // One state transition keeps status/data/error mutually consistent.
    const [state, setState] = useState({ status: 'loading', data: null, error: null });
    const [attempt, setAttempt] = useState(0);
    const loggerRef = useRef(logger);

    // Logger changes affect future reports, not the active load's identity.
    useEffect(() => { loggerRef.current = logger; }, [logger]);

    const warn = useCallback((message) => {
      // Logging must not turn an already handled storage failure into a rejection.
      try {
        // Observe asynchronous logger failures as well as synchronous throws.
        Promise.resolve(loggerRef.current?.warn?.(message)).catch(() => {});
      } catch { /* Best-effort logging. */ }
    }, []);

    const reportError = useCallback((error, operation) => {
      const details = { operation, storageKey };
      const log = (reportedError) => {
        try {
          const currentLogger = loggerRef.current;
          const report = currentLogger?.error ?? currentLogger?.warn;
          if (typeof report === 'function') {
            const message = `Persistence ${operation} failed for ${storageKey}.`;
            Promise.resolve(Reflect.apply(report, currentLogger, [message, reportedError])).catch(() => {});
          }
        } catch { /* A broken logger must not mask the storage error. */ }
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

    useEffect(() => {
      // Each effect owns only its own completion. Cleanup invalidates stale
      // Strict Mode/retry/unmount results without changing the load(key) signature.
      // This ignores obsolete results; it does not cancel the underlying I/O.
      let active = true;
      setState({ status: 'loading', data: null, error: null });

      async function loadData() {
        try {
          if (typeof load !== 'function') {
            const message = `Cannot load, load handler is not specified for ${componentName}, with storage key ${storageKey}.`;
            warn(message);
            throw new TypeError(message);
          }
          const data = await load(storageKey);
          if (active) setState({ status: 'ready', data, error: null });
        } catch (error) {
          if (!active) return;
          setState({ status: 'error', data: null, error });
          reportError(error, 'load');
        }
      }

      void loadData();
      return () => { active = false; };
      // Factory configuration is fixed; only an explicit retry starts a new load.
    }, [attempt, reportError, warn]);

    // A stable, immediately available callback catches save failures and
    // uses the latest committed logger without triggering a reload on prop changes.
    const handleSave = useCallback(async (data) => {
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

    const retry = useCallback(() => setAttempt((value) => value + 1), []);

    if (state.status === 'loading') return placeholder;
    if (state.status === 'error') {
      return typeof errorFallback === 'function'
        ? errorFallback({ error: state.error, retry, storageKey })
        : errorFallback;
    }

    // Mapping is a render operation, not storage I/O. Exceptions propagate
    // to React boundaries; nullish output deliberately injects no loaded props.
    const loadedProps = mapLoadedProps ? mapLoadedProps(state.data, props, { storageKey }) : state.data;
    const componentProps = { ...props, ...loadedProps, [onSaveProp]: handleSave };
    if (forwardedRef != null) componentProps.ref = forwardedRef;
    return <Component {...componentProps} />;
  }

  function Persisted(callerProps, forwardedRef) {
    const props = withoutCallerRef(callerProps);
    const resourceKey = typeof storageKey === 'function' ? validateStorageKey(storageKey(props)) : storageKey;
    return <Resource key={resourceKey} resourceKey={resourceKey} originalProps={props}
      forwardedRef={forwardRef ? forwardedRef : undefined} />;
  }
  const Wrapper = forwardRef ? React.forwardRef(Persisted) : Persisted;
  Wrapper.displayName = `Persisted(${componentName})`;
  return Wrapper;
}
