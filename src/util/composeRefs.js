/** MIT License. Copyright (c) 2026 Michael Ko. */
import { version } from 'react';

/**
 * Creates a callback that shares attachment and cleanup across ref destinations.
 * See docs/API.md for the complete contract.
 * @param {...(Function|{current: any}|null|undefined)} refs Ref destinations.
 * @returns {Function} A ref callback; React 19 receives an idempotent disposer.
 */
export default function composeRefs(...refs) {
  // Validate before mutating destinations; nullish slots are placeholders.
  for (const ref of refs) {
    if (
      ref !== null &&
      ref !== undefined &&
      typeof ref !== 'function' &&
      !(typeof ref === 'object' && 'current' in ref)
    ) {
      throw new TypeError('composeRefs expects callback refs, object refs, or nullish values.');
    }
  }
  const owners = new WeakMap();
  let currentSession;
  let latestOperation;
  return function composedRef(node) {
    // Publish ownership before releasing a predecessor: cleanup may synchronously
    // attach a newer node, and the outer call must not overwrite that attachment.
    const operation = {};
    latestOperation = operation;
    const previous = currentSession;
    currentSession = undefined;
    if (previous) previous.release();
    if (latestOperation !== operation || node === null || node === undefined) return;

    const cleanups = [];
    const destinations = [];
    let released = false;
    const session = { release };
    currentSession = session;
    function release() {
      if (released) return;
      released = true;
      if (currentSession === session) currentSession = undefined;
      if (latestOperation === operation) latestOperation = {};
      let failed = false;
      let firstError;
      for (const cleanup of cleanups) {
        try {
          cleanup();
        } catch (error) {
          if (!failed) {
            failed = true;
            firstError = error;
          }
        }
      }
      // Keep duplicate slots independently observable until all old cleanups
      // finish, but never remove the ownership installed by a reentrant call.
      for (const ref of destinations) {
        if (owners.get(ref) === operation) owners.delete(ref);
      }
      if (failed) throw firstError;
    }
    function registerCleanup(cleanup) {
      // A callback can return its disposer after a nested call released this
      // session. Release that late resource now rather than losing its cleanup.
      if (released) cleanup();
      else cleanups.push(cleanup);
    }
    try {
      for (const ref of refs) {
        if (latestOperation !== operation) break;
        if (ref === null || ref === undefined) continue;
        owners.set(ref, operation);
        destinations.push(ref);
        if (typeof ref === 'function') {
          const cleanup = ref(node);
          registerCleanup(
            typeof cleanup === 'function'
              ? cleanup
              : () => {
                  const owner = owners.get(ref);
                  if (owner === undefined || owner === operation) ref(null);
                }
          );
        } else {
          ref.current = node;
          registerCleanup(() => {
            const owner = owners.get(ref);
            if (owner === undefined || owner === operation) {
              ref.current = null;
            }
          });
        }
      }
    } catch (error) {
      // Preserve an attachment failure while rolling back prior successful slots.
      // A newer reentrant session has its own owner and remains independent.
      try {
        release();
      } catch {
        /* The original attachment failure takes precedence. */
      }
      throw error;
    }
    // React 18 uses null detachment; React 19 accepts an idempotent disposer.
    return Number.parseInt(version, 10) >= 19 ? release : undefined;
  };
}
