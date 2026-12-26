"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = iterateChildElements;
/**
 * MIT License
 * Copyright (c) 2026 Michael Ko.
 */

// Iterator records capture methods once, including accessor-backed ones.
// Callable objects are valid iterator/result objects under the iterator protocol.
function isObject(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function');
}
function pushIterator(stack, iterable, method) {
  const iterator = Reflect.apply(method, iterable, []);
  if (!isObject(iterator)) throw new TypeError('Child iterator must be an object.');
  const record = {
    iterator,
    nextMethod: undefined
  };
  // Track an acquired iterator before accessing user-controlled next, so
  // a throwing getter still participates in the library's all-iterators cleanup.
  stack.push(record);
  record.nextMethod = iterator.next;
}

/**
 * Share depth-first structural traversal without cloning/rewriting keys.
 * Arrays/iterables are transparent containers; only `deep` enters element props.
 * Retains the library's existing element-like `{ props, type?, key? }` support.
 * Does not execute components, enter portals, or traverse their rendered DOM.
 * An explicit iterator stack also avoids recursion overflow on deeply nested arrays.
 */
function iterateChildElements(children) {
  let deep = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
  return function* () {
    const stack = [];
    let iterationFailed = false;
    try {
      const root = [children];
      pushIterator(stack, root, root[Symbol.iterator]);
      while (stack.length) {
        const _stack = stack[stack.length - 1],
          iterator = _stack.iterator,
          nextMethod = _stack.nextMethod;
        const next = Reflect.apply(nextMethod, iterator, []);
        // Reject malformed results before property access; a stream of
        // primitives must throw rather than spin forever or silently lose children.
        if (!isObject(next)) throw new TypeError('Child iterator next() must return an object.');
        if (next.done) {
          stack.pop();
          continue;
        }
        const child = next.value;
        if (child == null || typeof child !== 'object') continue;
        if (Array.isArray(child)) {
          pushIterator(stack, child, child[Symbol.iterator]);
        } else if (child.props != null && typeof child.props === 'object') {
          yield child;
          if (deep && child.props.children != null) {
            const descendants = [child.props.children];
            pushIterator(stack, descendants, descendants[Symbol.iterator]);
          }
        } else {
          // A getter may return a different factory on each access.
          const method = child[Symbol.iterator];
          if (typeof method === 'function') pushIterator(stack, child, method);
        }
      }
    } catch (error) {
      // Keep an iteration failure as the primary error, including a thrown
      // undefined/null value. Cleanup failures must not replace the original cause.
      iterationFailed = true;
      throw error;
    } finally {
      // Close every unfinished iterator in reverse order, even when a return
      // method/getter throws. On a normal early exit, report the first close failure
      // only after all remaining cleanups; never mutate a caller-owned error object.
      let cleanupFailed = false;
      let cleanupError;
      for (let i = stack.length - 1; i >= 0; i--) {
        try {
          var _stack$i$iterator$ret, _stack$i$iterator;
          (_stack$i$iterator$ret = (_stack$i$iterator = stack[i].iterator).return) === null || _stack$i$iterator$ret === void 0 || _stack$i$iterator$ret.call(_stack$i$iterator);
        } catch (error) {
          if (!cleanupFailed) {
            cleanupFailed = true;
            cleanupError = error;
          }
        }
      }
      if (!iterationFailed && cleanupFailed) throw cleanupError;
    }
  }();
}
//# sourceMappingURL=iterateChildElements.cjs.map
