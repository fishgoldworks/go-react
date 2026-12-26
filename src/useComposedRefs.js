/** MIT License. Copyright (c) 2026 Michael Ko. */
import { useMemo, useRef } from 'react';
import composeRefs from './util/composeRefs';

/**
 * Memoize ref composition. Keep the number/order of slots fixed; use null for
 * an optional ref. Replacing a slot creates a new callback so React reattaches.
 * @param {...(Function|{current: any}|null|undefined)} refs Ref destinations.
 * @returns {Function} Composed ref, stable while the destinations are unchanged.
 */
export default function useComposedRefs(...refs) {
  // React dependency-array lengths must stay fixed. Fail explicitly rather
  // than returning a stale callback when a caller conditionally changes arity.
  const arity = useRef(refs.length);
  if (arity.current !== refs.length) {
    throw new TypeError('useComposedRefs requires a fixed number of ref slots; use null for optional refs.');
  }
  return useMemo(() => composeRefs(...refs), refs);
}
