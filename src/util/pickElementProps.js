/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

import React from 'react';
import pickValidDomProps from './pickValidDomProps';

/**
 * Picks the props that should be forwarded to a rendered "element"
 * based on the `type` (often an `as` prop).
 *
 * Behaviour:
 * - If `props` is null/undefined → returned as-is.
 * - If `type` is `React.Fragment` → returns an empty object (no DOM node to attach props to).
 * - If `type` is a string tag name (e.g. "div", "input") →
 *     returns only props that are valid DOM attributes for that tag.
 * - Otherwise (`type` is a custom component / function / class / object) →
 *     returns the original `props` without filtering.
 *
 * This is intended for components that support an `as` prop and need
 * consistent, safe prop forwarding to host elements, fragments, or
 * custom components.
 *
 * @param {Object|null|undefined} props
 *   The full props object to filter/forward.
 * @param {string|React.ComponentType|typeof React.Fragment} type
 *   The render target: tag name, Fragment, or component.
 * @returns {Object|null|undefined}
 *   A props object appropriate for `type`.
 *
 * @version 1.0.0
 * @author Michael Ko
 */
export function pickElementProps(props, type) {
  if (props === null || props === undefined) {
    return props;
  }

  // No actual DOM node for Fragment
  if (type === React.Fragment) {
    return {};
  }

  // Host DOM element: filter to known DOM props
  if (typeof type === 'string') {
    return pickValidDomProps(props, type);
  }

  // Custom component / anything else: pass everything through
  return props;
}

export default pickElementProps;
