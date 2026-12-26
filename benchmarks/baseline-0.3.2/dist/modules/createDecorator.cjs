"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = createDecorator;
var _react = _interopRequireDefault(require("react"));
const _excluded = ["children"];
/**
 * MIT License
 * Copyright (c) 2025 Michael Ko.
 */
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
function _objectWithoutProperties(e, t) { if (null == e) return {}; var o, r, i = _objectWithoutPropertiesLoose(e, t); if (Object.getOwnPropertySymbols) { var n = Object.getOwnPropertySymbols(e); for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]); } return i; }
function _objectWithoutPropertiesLoose(r, e) { if (null == r) return {}; var t = {}; for (var n in r) if ({}.hasOwnProperty.call(r, n)) { if (-1 !== e.indexOf(n)) continue; t[n] = r[n]; } return t; }
const FIRST_TO_LAST = 'first-to-last';
const LAST_TO_FIRST = 'last-to-first';

/**
 * Every layer is an element with a stable component type and per-name
 * parameters. React owns its hooks; toggling a layer cannot change the parent's
 * hook sequence. Changing the nesting can still remount descendants normally.
 */
function applyDecorators(child, decorators, context) {
  return decorators.reduce((acc, _ref) => {
    let name = _ref.name,
      Component = _ref.Component,
      params = _ref.params,
      legacy = _ref.legacy;
    const componentProps = legacy ? {
      decoratorParams: params,
      decoratorContext: context
    } : {
      ...params
    };
    return /*#__PURE__*/_react.default.createElement(Component, {
      ...componentProps,
      key: name
    }, acc);
  }, child);
}

/**
 * Creates a higher-order component (HOC) that applies multiple decorators to a child component.
 * The order of decorators can be specified explicitly via options. By default, decorators are applied
 * in the order they are specified in the props, from first to last.
 *
 * @param {Object} decoratorMappings - A mapping of prop keys to React component decorators. Each key represents
 *                                a prop that, when true, will apply the corresponding decorator to the child component.
 * @param {Object} [options] - Configuration options for customising decorator behaviour.
 * @param {(string|string[])} [options.order] - Controls the order of decorator application:
 *  - "first-to-last" applies decorators from first to last (innermost to outermost), which is the default.
 *  - "last-to-first" applies them from last to first (outermost to innermost).
 *  - Array of strings: Specifies exact decorator application order, in application order (innermost to outermost), preserving the existing behaviour.
 * @param {'component'|'legacy'} [options.mode='component'] - Component mode
 * renders mappings as React components (including memo/forwardRef/class types).
 * Legacy mode adapts hook-free `(params, { props })` callbacks. Existing callbacks
 * that read the second argument must explicitly select legacy mode.
 * @returns {Function} A higher-order component that takes props and children, applying the decorators dynamically.
 *
 * @example - Applying decorators with default settings
 * const Decorator = createDecorator({
 *   withRedBorder: RedBorderDecorator,
 *   withBlueBorder: BlueBorderDecorator
 * });
 *
 * <Decorator withRedBorder withBlueBorder>
 *   <MyComponent />
 * </Decorator>
 *
 * This will result in:
 * <BlueBorderDecorator>
 *   <RedBorderDecorator>
 *     <MyComponent />
 *   </RedBorderDecorator>
 * </BlueBorderDecorator>
 *
 * @example - With a pre-configured order
 * const Decorator = createDecorator({
 *   withRedBorder: RedBorderDecorator,
 *   withBlueBorder: BlueBorderDecorator
 * }, { order: ['withBlueBorder', 'withRedBorder'] });
 *
 * <BorderDecorator withRedBorder withBlueBorder>
 *   <MyComponent />
 * </BorderDecorator>
 *
 * This will result in:
 * <RedBorderDecorator>
 *   <BlueBorderDecorator>
 *     <MyComponent />
 *   </BlueBorderDecorator>
 * </RedBorderDecorator>
 *
 * @author Michael Ko
 * @version 1.2.1
 */
function createDecorator(decoratorMappings) {
  let options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
  const _ref2 = options ?? {},
    _ref2$mode = _ref2.mode,
    mode = _ref2$mode === void 0 ? 'component' : _ref2$mode;
  if (mode !== 'component' && mode !== 'legacy') {
    throw new TypeError('Decorator mode must be "component" or "legacy".');
  }

  // Cache legacy adapters for this factory, not during component render.
  // Snapshot the mappings: create a new factory to replace a mapped component.
  const mappings = new Map(Object.keys(decoratorMappings).map(name => {
    const decorator = decoratorMappings[name];
    if (mode === 'legacy' && typeof decorator !== 'function') {
      throw new TypeError(`Legacy decorator "${name}" must be a function.`);
    }
    const Component = mode === 'legacy' ? function LegacyDecorator(_ref3) {
      let decoratorParams = _ref3.decoratorParams,
        decoratorContext = _ref3.decoratorContext,
        children = _ref3.children;
      return decorator({
        ...decoratorParams,
        children
      }, decoratorContext);
    } : decorator;
    return [name, Component];
  }));
  return function DynamicDecorator(props) {
    const children = props.children,
      restProps = _objectWithoutProperties(props, _excluded);

    // Each application has its own params, even when two aliases use the
    // same component. Only own mapping names with truthy input flags are active.
    const selected = Object.keys(restProps).filter(name => restProps[name] && mappings.has(name) && mappings.get(name)).map(name => ({
      name,
      Component: mappings.get(name),
      params: restProps[name],
      legacy: mode === 'legacy'
    }));
    let decorators = selected;
    if ((options === null || options === void 0 ? void 0 : options.order) === LAST_TO_FIRST) {
      decorators = [...selected].reverse();
    } else if (Array.isArray(options === null || options === void 0 ? void 0 : options.order)) {
      // Explicit order orders/selects active entries; it never enables
      // absent or false flags. Entries omitted from the list remain excluded.
      const active = new Map(selected.map(entry => [entry.name, entry]));
      decorators = options.order.map(name => active.get(name)).filter(Boolean);
    } else if ((options === null || options === void 0 ? void 0 : options.order) !== undefined && options.order !== FIRST_TO_LAST) {
      console.warn(`Invalid decorator order value: '${options.order}'. Expected '${FIRST_TO_LAST}', '${LAST_TO_FIRST}', or an array of strings referencing decorator names.`);
    }
    return applyDecorators(children, decorators, {
      props
    });
  };
}
//# sourceMappingURL=createDecorator.cjs.map
