/**
 * MIT License
 * Copyright (c) 2026 Michael Ko.
 */

import createInjector from './createInjector';

function defaultGet(dataSource, key) {
  const resolve = dataSource?.resolve;
  return typeof resolve === 'function'
    ? Reflect.apply(resolve, dataSource, [key])
    : dataSource?.[key];
}

function defaultMap(values, context) {
  const { mapper, keys } = context;
  if (typeof mapper === 'function') return mapper(values, context);
  // createInjector normalizes object-form `as` to the same string alias.
  return typeof keys === 'string' ? { [keys]: values } : values;
}

/**
 * Configures an application's dependency-injection helper using createInjector.
 * Callable source.resolve methods retain their receiver; other sources use
 * property lookup. Resolution and mapping run before component overrides.
 *
 * @param {Object} [options={}] - Factory configuration.
 * @param {*} [options.dataSource] - Static source or React context.
 * @param {'auto'|'static'|'context'} [options.sourceType='auto'] - Source interpretation.
 * @param {Function} [options.get] - Optional (source, key, context) lookup replacement.
 * @param {Function} [options.map] - Optional (values, context) mapping replacement;
 * takes precedence over local mappers, which it may call via context.mapper.
 * @param {boolean|Object} [options.overrideUserProps=false] - Injected-prop precedence.
 * @param {boolean} [options.forwardRef=true] - Forward refs to the wrapped component.
 * @param {Function} [options.setup] - Source-scoped setup(context); may return a disposer.
 * @param {Function} [options.cleanup] - Runs after disposal with the setup snapshot.
 * @returns {Function} provide(Component, keys?, mapper?, metadata?), also accepting
 * the injector's object overload. Its immutable `overrides` property holds a
 * mutable WeakMap keyed by original components. Entries are props objects or
 * synchronous (context) => props factories; falsy entries/results are ignored.
 * Changes are observed on later renders and do not trigger updates themselves.
 * @throws {TypeError} If options is not an object or a supplied callback is invalid.
 * @example
 * const provide = createProvide({ dataSource: { dep1: 'one', dep2: 'two' } });
 * const Provided = provide(MyReactComponent, ['dep1', 'dep2']);
 * provide.overrides.set(MyReactComponent, { dep1: 'preview' });
 */
export default function createProvide(options = {}) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('createProvide: options must be an object.');
  }

  const {
    get = defaultGet,
    map = defaultMap,
    overrideUserProps = false,
    forwardRef = true,
    ...injectorOptions
  } = options;

  for (const [name, callback] of [
    ['get', get], ['map', map],
    ['setup', injectorOptions.setup], ['cleanup', injectorOptions.cleanup],
  ]) {
    if (callback !== undefined && typeof callback !== 'function') {
      throw new TypeError(`createProvide: ${name} must be a function.`);
    }
  }

  const overrides = new WeakMap();
  const provide = createInjector({
    ...injectorOptions,
    overrideUserProps,
    forwardRef,
    get,
    map(values, context) {
      const mappedValues = map(values, context);
      const override = overrides.get(context.Component);
      const overrideProps = typeof override === 'function' ? override(context) : override;
      // Keep spread here: an undefined override must erase a mapped value
      // before the injector applies its final defined-value caller-prop merge.
      return overrideProps ? { ...mappedValues, ...overrideProps } : mappedValues;
    },
  });

  Object.defineProperty(provide, 'overrides', {
    value: overrides,
    enumerable: true,
    writable: false,
    configurable: false,
  });
  return provide;
}
