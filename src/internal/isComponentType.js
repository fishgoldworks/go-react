/** MIT License. Copyright (c) 2026 Michael Ko. */
import React from 'react';
// Support the documented React 18/19 element types without mistaking an
// already-created element for a component or executing a lazy initializer.
const wrappers = new Set(['react.memo', 'react.forward_ref', 'react.lazy'].map(Symbol.for));
export default function isComponentType(type) {
  return typeof type === 'string' || typeof type === 'function' ||
    type === React.Fragment || type === React.StrictMode || type === React.Suspense || type === React.Profiler ||
    (type != null && typeof type === 'object' && wrappers.has(type.$$typeof));
}
