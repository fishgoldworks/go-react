/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */

const GLOBAL_ATTRIBUTES = new Set([
  // React-style generic DOM props
  'id',
  'className',
  'style',
  'title',
  'role',
  'tabIndex',
  'hidden',
  'draggable',
  'spellCheck',
  'contentEditable',
  'dir',
  'lang',
  'accessKey',
  'inputMode',
  'enterKeyHint',

  // Links / navigation-ish
  'href',
  'target',
  'rel',

  // Forms / accessibility-ish
  'name',
  'type',
  'value',
  'defaultValue',
  'disabled',
  'required',
  'placeholder',
  'readOnly',
  'autoFocus',
  'autoComplete',

  // Misc React props that map to DOM
  'htmlFor', // label
  'src',
  'srcSet',
  'alt',
  'width',
  'height',

  // Styling/layout
  'align',
  'colSpan',
  'rowSpan'
]);

// Extra attributes per element type (lowercase tag name)
const SUBMIT_ATTRIBUTES = ['form', 'formAction', 'formEncType', 'formMethod', 'formNoValidate', 'formTarget'];
const ELEMENT_ATTRIBUTES = {
  // Preserve uncontrolled checkbox state and commonly used input metadata.
  input: new Set(['min', 'max', 'step', 'pattern', 'checked', 'defaultChecked', 'multiple', 'accept', 'maxLength', 'minLength', 'size', 'list', 'capture', ...SUBMIT_ATTRIBUTES]),
  textarea: new Set(['rows', 'cols', 'wrap', 'maxLength', 'minLength', 'form']),
  select: new Set(['multiple', 'size', 'value', 'defaultValue', 'form']),
  img: new Set(['loading', 'decoding', 'sizes']),
  form: new Set(['action', 'method', 'encType', 'noValidate']),
  button: new Set(['type', 'value', 'autoFocus', 'disabled', ...SUBMIT_ATTRIBUTES]),
  fieldset: new Set(['form']),
  object: new Set(['form']),
  output: new Set(['form']),
  details: new Set(['open']),
  dialog: new Set(['open']),
  // Media controls must survive prop forwarding.
  video: new Set(['controls', 'autoPlay', 'loop', 'muted', 'preload', 'poster', 'playsInline', 'crossOrigin']),
  audio: new Set(['controls', 'autoPlay', 'loop', 'muted', 'preload', 'crossOrigin'])
};

// Common SVG geometry/presentation props need their React casing intact.
// This is deliberately a maintained allowlist, not an exhaustive DOM schema.
const SVG_TAGS = new Set([
  'svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
  'polygon', 'text', 'tspan', 'textpath', 'use', 'symbol', 'clippath', 'mask',
  'pattern', 'lineargradient', 'radialgradient', 'stop', 'image', 'marker', 'filter'
]);
const SVG_ATTRIBUTES = new Set([
  'viewBox', 'preserveAspectRatio', 'xmlns', 'fill', 'fillOpacity', 'fillRule',
  'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray',
  'strokeDashoffset', 'strokeMiterlimit', 'strokeOpacity', 'd', 'x', 'y', 'x1',
  'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'points', 'transform', 'opacity',
  'clipPath', 'clipRule', 'mask', 'vectorEffect', 'gradientUnits', 'gradientTransform',
  'offset', 'stopColor', 'stopOpacity', 'patternUnits', 'patternContentUnits',
  'patternTransform', 'markerStart', 'markerMid', 'markerEnd', 'xlinkHref'
]);

/**
 * Checks whether a React prop name should be treated as a valid DOM attribute
 * for the given element type.
 *
 * Behaviour:
 * - Always allows `data-*` and `aria-*` attributes.
 * - Always allows React event handlers (e.g. `onClick`, `onChange`).
 * - Explicitly disallows `children` and `dangerouslySetInnerHTML`.
 * - Allows globally recognised DOM props (e.g. `className`, `id`, `href`, `src`).
 * - When `type` is a string tag name (e.g. `"input"`, `"textarea"`), also
 *   allows element-specific attributes for that tag.
 * - When `type` is omitted or not a string, only global/data/aria/event props
 *   are considered valid.
 *
 * @param {string} prop  React prop name (e.g. `"className"`, `"htmlFor"`, `"onClick"`).
 * @param {string} [type]  Optional tag name (e.g. `"div"`, `"input"`, `"button"`).
 * This non-exhaustive name allowlist does not validate values, sanitise
 * URLs/HTML, or guarantee that every onX name is a supported native React event.
 * Applications can explicitly forward additional attributes through rootProps.
 * @returns {boolean} True if this allowlist recognises the prop name.
 *
 * @author Michael Ko
 * @version 1.0.0
 */
function isValidDomProp(prop, type) {
  // Reject malformed names without throwing in the name-based filter.
  if (typeof prop !== 'string') return false;
  // Always allow data-* and aria-* attributes
  if (prop.startsWith('data-') || prop.startsWith('aria-')) {
    return true;
  }

  // Allow event handlers: onClick, onChange, onMouseEnter, etc.
  if (/^on[A-Z]/.test(prop)) {
    return true;
  }

  // Some React internals we never want to forward to the real DOM
  if (prop === 'children' || prop === 'dangerouslySetInnerHTML') {
    return false;
  }

  // Global attributes (shared across most elements)
  if (GLOBAL_ATTRIBUTES.has(prop)) {
    return true;
  }

  const tag = typeof type === 'string' ? type.toLowerCase() : null;

  // Unknown tag names must never select inherited object methods.
  if (tag && Object.prototype.hasOwnProperty.call(ELEMENT_ATTRIBUTES, tag) && ELEMENT_ATTRIBUTES[tag].has(prop)) {
    return true;
  }

  if (tag && SVG_TAGS.has(tag) && SVG_ATTRIBUTES.has(prop)) return true;

  // By default, treat unknown props as invalid.
  return false;
}

export default isValidDomProp;
