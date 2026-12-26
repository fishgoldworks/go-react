/**
 * MIT License
 * Copyright (c) 2023 Michael Ko.
 */

import React, { useCallback, useEffect, useState } from 'react';
import withoutCallerRef from './internal/withoutCallerRef';
import createSourceReader from './internal/createSourceReader';
import getComponentName from './internal/getComponentName';
// Merge caller-owned prop names without prototype-setter side effects.
import withDefaults, { mergeWithPolicy, setOwnProp } from './internal/mergeProps';

const defaultGet = (obj, key) => {
  return obj?.[key];
};

function validatePolicies(forwardRef, overrideUserProps) {
  if (forwardRef !== undefined && typeof forwardRef !== 'boolean') {
    throw new TypeError('Invalid injector configuration: forwardRef must be a boolean.');
  }
  if (overrideUserProps !== undefined && typeof overrideUserProps !== 'boolean' &&
      (overrideUserProps === null || typeof overrideUserProps !== 'object' || Array.isArray(overrideUserProps))) {
    throw new TypeError('Invalid injector configuration: overrideUserProps must be a boolean or a policy object.');
  }
}

/**
 * @typedef {Object} InjectionContext
 * @property {any} dataSource - The source from which data is retrieved.
 * @property {Function} get - The function used to retrieve a value from the data source based on a key.
 * @property {Function} map - The function used to map retrieved values to props.
 * @property {(string[]|string)} keys - An array of string keys or a single string key used for retrieving values or the entire data source.
 * @property {Function} mapper - A function that maps the retrieved data to component props.
 * @property {React.ComponentType} Wrapper - The wrapping component created by `withInjectedProps`.
 * @property {React.ComponentType} Component - The component type that is being wrapped.
 * @property {Object} props - Caller props excluding the ref.
 * @property {React.Ref} ref - The forwarded ref for the component.
 * @property {Function} forceUpdate - A function to force the component to re-render.
 */

/**
 * Creates a function that produces higher-order components (HOCs) which inject values from a specified data source
 * (e.g., a React Context object or any other object) as additional props into a wrapped component.
 *
 * The returned `withInjectedProps` function supports flexible strategies for mapping values from the data source
 * to component props. Injected props can optionally override user-specified props, and the `ref` can be forwarded
 * to the wrapped component if needed.
 *
 * @param {Object} config - The injector configuration.
 *
 * @param {(React.Context|*)} [config.dataSource] - The data source from which values will be retrieved from.
 * @param {'auto'|'static'|'context'} [config.sourceType='auto'] - Explicit
 * source interpretation. Static mode can even inject a React context object itself.
 *
 * @param {Function} [config.get=defaultGet] - A function that retrieves a value from the data source based on a specified key. This function is used when an array of keys is provided to retrieve individual values.
 *
 * Function parameters:
 * 1. `dataSource` - The data source from which values are retrieved.
 * 2. `key` - A key used to retrieve a specific value from the data source.
 * 3. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.map] - A function used to map retrieved data from the data source to props that will be injected into the component.
 *
 * Function parameters:
 * 1. `values` - An object mapping each key from `keys` to its retrieved data.
 * 2. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.setup] - Runs on mount and source-identity
 * changes. May return a disposer. Props-only rerenders do not rerun setup.
 *
 * Function parameters:
 * 1. `injectionContext` - {@link InjectionContext}
 *
 * @param {Function} [config.cleanup] - Runs after the optional disposer on
 * source replacement/unmount, using the same snapshot that was passed to setup.
 *
 * Function parameters:
 * 1. `injectionContext` - {@link InjectionContext}
 *
 * @param {(boolean|Object)} [config.overrideUserProps=false] - Whether injected props should override user-specified props. If an object is passed, it specifies the behaviour for each individual property.
 *
 * @param {boolean} [config.forwardRef=false] - Whether to forward the `ref` to the wrapped component.
 *
 * @returns {Function} The `withInjectedProps` function, which returns a higher-order component that injects props into the wrapped component based on the configured data source and mapping logic.
 *
 * @example
 * // Using an object as the data source
 * const data = { a: 1, b: 2 };
 *
 * const inject = createInjector({
 *   dataSource: data,
 *   overrideUserProps: true // injected props will override user-specified props
 * });
 *
 * function MyComponent({ a, b }) {
 *   return <div>{a}: {b}</div>;
 * }
 *
 * // Injects the 'a' and 'b' properties into MyComponent.
 * const MyComponentInjected = inject(MyComponent, ['a', 'b']);
 *
 * // Since overrideUserProps is true, the injected 'a' prop will override the user-specified 'a' prop.
 * // Result: <MyComponent a={1} b={2} />
 * const App = () => (
 *   <MyComponentInjected a={3} />
 * )
 *
 * @author Michael Ko
 * @version 1.5.1
 */
export default function createInjector(config = {}) {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new TypeError('createInjector: config must be an object.');
  }
  const { dataSource, sourceType = 'auto', get = defaultGet, map, overrideUserProps = false, forwardRef = false, setup, cleanup } = config;
  validatePolicies(forwardRef, overrideUserProps);
  for (const [name, callback] of Object.entries({ get, map, setup, cleanup })) {
    if (callback !== undefined && typeof callback !== 'function') {
      throw new TypeError(`createInjector: ${name} must be a function.`);
    }
  }
  // Only actual contexts reach useContext. Falsy static values stay intact.
  const useSource = createSourceReader(dataSource, sourceType);

  /**
   * Creates a higher-order component (HOC) that injects additional props mapped using the provided mapper, into the specified component.
   *
   * @param {React.ComponentType} Component - The component to inject the props into.
   * @param {string[]|string|Object} [keys] - An array selects source keys and is copied once. A string
   * names the destination prop for the entire source (unless a mapper is supplied).
   * @param {Function} [mapper] - The mapper function used to transform the retrieved data into props that will be injected into the component.
   *  - If `keys` is an array, the function receives an object where each key-value pair corresponds to the retrieved data for each key specified in `keys`. The mapper should return an object that maps these values to new prop names as needed.
   *  - If `keys` is a single string, the function receives the entire data source
   *    as its first parameter and returns the final prop mapping (unchanged contract).
   *  - If the mapper function is not specified, the retrieved data is directly injected as props into the component, with the key names as prop names when `keys` is an array, or the single key as the injected prop name if `keys` is a string.
   * @param {*} [options] - An optional parameter which can be used to add additional behaviours.
   *
   * @returns {Function} The higher-order component that renders the specified component with the injected props.
   *
   * @example - Injecting a value from a React Context.
   * // Assuming we have already defined a React Context called MyContext.
   * const injectProps = createInjector({ dataSource: MyContext });
   *
   * // Injects the value from the MyContext.
   * // Result: <MyComponent data={{ a: 1, b: 2 }} />
   * const MyComponentInjected = injectProps(MyComponent, 'data');
   *
   * <MyContext.Provider value={{ a: 1, b: 2 }}>
   *   <MyComponentInjected />
   * </MyContext.Provider>
   *
   * @example - Injecting specific properties from the data source.
   * const injectProps = createInjector({ dataSource: { a: 1, b: 2 } });
   *
   * // Injects the 'a' and 'b' properties from the data source.
   * // Result: <MyComponent a={1} b={2} />
   * const MyComponentInjected = injectProps(MyComponent, ['a', 'b']);
   *
   * @example - Mapping retrieved values using a custom mapper function.
   * const injectProps = createInjector({ dataSource: { a: 1, b: 2} });
   *
   * // Maps the 'a' and 'b' values from the data source, and an additional prop.
   * // Result: <MyComponent foo={1} bar={2} chu={3} />
   * const MyComponentInjected = injectProps(MyComponent, ['a', 'b'], ({ a, b }) => {
   *   return {
   *     foo: a,
   *     bar: b,
   *     chu: 3
   *   };
   * });
   *
   */
  function withInjectedProps(Component, keys, mapper, options) {
    let wrapperOverride = overrideUserProps;
    let wrapperForwardRef = forwardRef;
    if (keys !== null && typeof keys === 'object' && !Array.isArray(keys)) {
      if (mapper !== undefined || options !== undefined) {
        throw new TypeError('Do not combine injector object configuration with positional arguments.');
      }
      const settings = { ...keys };
      const hasSelect = Object.prototype.hasOwnProperty.call(settings, 'select');
      const hasAs = Object.prototype.hasOwnProperty.call(settings, 'as');
      const allowed = ['select', 'as', 'map', 'overrideUserProps', 'forwardRef', 'metadata'];
      if (Object.keys(settings).some(key => !allowed.includes(key)) ||
          (hasSelect && hasAs) || (hasSelect && !Array.isArray(settings.select)) ||
          (hasAs && typeof settings.as !== 'string')) {
        throw new TypeError('Invalid injector configuration: use select OR as, map, overrideUserProps, forwardRef, and metadata.');
      }
      validatePolicies(settings.forwardRef, settings.overrideUserProps);
      keys = hasSelect ? settings.select : settings.as;
      mapper = settings.map;
      options = settings.metadata;
      wrapperOverride = settings.overrideUserProps ?? overrideUserProps;
      wrapperForwardRef = settings.forwardRef ?? forwardRef;
    }

    // Snapshot both call forms before validation so sparse slots become invalid entries.
    if (Array.isArray(keys)) {
      keys = [...keys];
      if (keys.some(key => typeof key !== 'string')) {
        throw new TypeError('Invalid injector configuration: selections must contain only strings.');
      }
    } else if (keys !== undefined && typeof keys !== 'string') {
      throw new TypeError('Invalid injector configuration: expected a selection array, alias or options object.');
    }
    if (mapper != null && typeof mapper !== 'function') {
      throw new TypeError('Invalid injector configuration: map must be a function or nullish.');
    }

    function InjectedComponent(callerProps, forwardedRef) {
      const props = withoutCallerRef(callerProps);
      const ref = wrapperForwardRef ? forwardedRef : undefined;
      const [_, setUpdateCounter] = useState(0);
      // Keep subscription callback identity stable across renders.
      const forceUpdate = useCallback(() => setUpdateCounter((val) => val + 1), []);

      const resolvedDataSource = useSource();

      const injectionContext = {
        dataSource: resolvedDataSource,
        get,
        map,
        keys,
        mapper,
        options,
        // Expose the returned public component in every callback, not
        // the internal render function used only when forwardRef is enabled.
        Wrapper,
        Component,
        props,
        ref,
        forceUpdate
      };

      useEffect(() => {
        // Setup owns this exact source snapshot, including under Strict Mode.
        const dispose = setup?.(injectionContext);
        return () => {
          try {
            if (typeof dispose === 'function') dispose();
          } finally {
            cleanup?.(injectionContext);
          }
        };
        // Source changes resubscribe; ordinary prop changes keep the current setup.
      }, [resolvedDataSource]);

      let retrievedValues;

      if (typeof keys === 'string') {
        retrievedValues = resolvedDataSource;
      } else if (Array.isArray(keys)) {
        retrievedValues = {};
        for (let i = 0; i < keys.length; i++) {
          const key = keys[i];
          // Selected keys are own data, never prototype assignments.
          setOwnProp(retrievedValues, key, get(resolvedDataSource, key, injectionContext));
        }
      }

      let mappedValues;

      if (map) {
        mappedValues = map(retrievedValues, injectionContext);
      } else if (typeof mapper === 'function') {
        mappedValues = mapper(retrievedValues, injectionContext);
      } else {
        // A string is the destination prop name, not permission to spread
        // the whole source. Custom map/mapper inputs remain unchanged.
        mappedValues = typeof keys === 'string' ? { [keys]: retrievedValues } : retrievedValues;
      }

      // A mapper can deliberately opt out of injection with null/undefined.
      mappedValues = mappedValues ?? {};

      let finalProps;

      // Null-prototype and cross-realm policy dictionaries are objects too.
      if (typeof wrapperOverride === 'object') {
        // Keep policy partition/merge work outside the component's hot
        // render function, sharing one owned result rather than two staging maps.
        finalProps = mergeWithPolicy(mappedValues, props, wrapperOverride);
      } else if (wrapperOverride) {
        finalProps = withDefaults(props, mappedValues);
      } else {
        finalProps = withDefaults(mappedValues, props);
      }

      // All three merge paths return a fresh writable props object.
      if (ref != null) finalProps.ref = ref;

      return <Component {...finalProps} />;
    }

    const Wrapper = wrapperForwardRef ? React.forwardRef(InjectedComponent) : InjectedComponent;
    Wrapper.displayName = `Injected(${getComponentName(Component)})`;
    return Wrapper;
  }

  return withInjectedProps;
}
