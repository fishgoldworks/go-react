import React, { StrictMode, createContext, useCallback, useMemo, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { EventEmitter } from 'events';
import * as GoReact from 'go-react';
import {
  Container,
  DynamicComponent,
  ErrorBoundary,
  EventComponent,
  FilteredChildren,
  composeEventHandlers,
  composeRefs,
  createEnhancer,
  createProvide,
  useComposedRefs,
  withPersistence
} from 'go-react';
import asArray from 'go-react/asArray';
import createProvideSubpath from 'go-react/createProvide';

export function createFixture() {
  const state = {
    mounts: 0,
    unmounts: 0,
    updates: 0,
    caught: 0,
    setups: 0,
    disposals: 0,
    activeSubscriptions: new Set(),
    activeRefs: new Set(),
    controller: null,
    controllerSetups: 0,
    controllerDisposals: 0,
    requests: [],
    loadErrors: [],
    saves: [],
    savedCallbacks: {},
    objectRef: { current: null },
    recoverable: [],
    eventOrder: [],
    refAttachments: 0,
    refDisposals: 0
  };
  const bus = new EventEmitter();
  const model = { label: 'first', bus, theme: { forcedProps: (_props, ctx) => ({ title: ctx.context.label }) } };
  const Source = createContext(model);
  function setup(context) {
    const source = context.dataSource ?? context.context;
    state.setups++;
    source.bus.on('change', context.forceUpdate);
    state.activeSubscriptions.add(context.forceUpdate);
    return () => {
      source.bus.removeListener('change', context.forceUpdate);
      state.activeSubscriptions.delete(context.forceUpdate);
      state.disposals++;
    };
  }
  const Provided = createProvide({ dataSource: Source, setup })(
    ({ label }) => <output data-testid="provided">{label}</output>,
    ['label']
  );
  const Enhanced = createEnhancer({ context: Source, setup })(
    ({ title }) => <output data-testid="enhanced">{title}</output>,
    'theme'
  );
  const controller = {
    setComponent(component) {
      state.controller = component;
      state.controllerSetups++;
      return () => {
        if (state.controller === component) state.controller = null;
        state.controllerDisposals++;
      };
    }
  };
  class Lifecycle extends EventComponent {
    render() {
      return <section data-testid="lifecycle">{this.props.children}</section>;
    }
  }
  const lifeProps = {
    eventContext: state,
    onMount(event, context) {
      check(event instanceof CustomEvent && event.detail.target instanceof Lifecycle, 'native lifecycle mount event');
      check(context === state, 'lifecycle event context');
      state.mounts++;
    },
    onUnmount() {
      state.unmounts++;
    },
    onUpdate() {
      state.updates++;
    }
  };
  function Editor({ resource, text, onSave }) {
    React.useEffect(() => {
      state.savedCallbacks[resource] = onSave;
    }, [resource, onSave]);
    return (
      <output data-testid="editor">
        {resource}:{text}
      </output>
    );
  }
  const Persisted = withPersistence(Editor, {
    storageKey: (props) => props.resource,
    load(key) {
      return new Promise((resolve, reject) => state.requests.push({ key, resolve, reject }));
    },
    save(key, value) {
      state.saves.push({ key, value });
    },
    placeholder: <output data-testid="loading">loading</output>,
    onError(error, details) {
      state.loadErrors.push({ message: error.message, ...details });
    }
  });
  function Leaf({ label }) {
    return (
      <label>
        {label}
        <input aria-label={label} defaultValue="draft" />
      </label>
    );
  }
  function Broken({ broken }) {
    if (broken) throw new Error('expected-browser-boundary-failure');
    return <output data-testid="boundary-healthy">healthy</output>;
  }
  function App() {
    const [resource, setResource] = useState('A');
    const [filter, setFilter] = useState(false);
    const [broken, setBroken] = useState(false);
    const [reset, setReset] = useState(0);
    const source = useMemo(() => model, []);
    const destination = useCallback((node) => {
      if (!node) return;
      state.activeRefs.add(node);
      state.refAttachments++;
      return () => {
        state.activeRefs.delete(node);
        state.refDisposals++;
      };
    }, []);
    const ref = useComposedRefs(state.objectRef, destination);
    const cancel = composeEventHandlers(
      (event) => {
        state.eventOrder.push('consumer');
        event.preventDefault();
      },
      () => state.eventOrder.push('internal')
    );
    return (
      <Source.Provider value={source}>
        <Lifecycle {...lifeProps}>
          <Container as="section" data-testid="container" rootProps={{ title: 'native-container' }}>
            <input aria-label="composed ref" ref={ref} defaultValue="reference" />
            <button onClick={cancel}>Cancel internal</button>
            <button
              onClick={() => {
                model.label = 'emitted';
                bus.emit('change');
              }}
            >
              Emit update
            </button>
            <button onClick={() => setFilter((value) => !value)}>Toggle filter</button>
            {['B', 'C', 'D'].map((key) => (
              <button key={key} onClick={() => setResource(key)}>
                Resource {key}
              </button>
            ))}
            <button onClick={() => setBroken(true)}>Break boundary</button>
            <button
              onClick={() => {
                setBroken(false);
                setReset((value) => value + 1);
              }}
            >
              Reset boundary
            </button>
            <Provided />
            <Enhanced />
            <DynamicComponent controller={controller} render={() => <span data-testid="dynamic">dynamic</span>} />
            <FilteredChildren filter={filter ? (child) => child.props.keep : undefined}>
              <Leaf key="removed" label="removed input" keep={false} />
              <Leaf key="retained" label="retained input" keep />
            </FilteredChildren>
            <Persisted resource={resource} />
            <ErrorBoundary
              resetKeys={[reset]}
              fallback={<output data-testid="boundary-failed">failed</output>}
              onCatch={(event) => {
                check(event.detail.error.message === 'expected-browser-boundary-failure', 'boundary event');
                state.caught++;
              }}
            >
              <Broken broken={broken} />
            </ErrorBoundary>
          </Container>
        </Lifecycle>
      </Source.Provider>
    );
  }
  let root;
  function snapshot() {
    return {
      mounts: state.mounts,
      unmounts: state.unmounts,
      updates: state.updates,
      caught: state.caught,
      setups: state.setups,
      disposals: state.disposals,
      subscriptions: state.activeSubscriptions.size,
      refs: state.activeRefs.size,
      objectRef: !!state.objectRef.current,
      refAttachments: state.refAttachments,
      refDisposals: state.refDisposals,
      controller: !!state.controller,
      controllerSetups: state.controllerSetups,
      controllerDisposals: state.controllerDisposals,
      requests: state.requests.map((request) => request.key),
      loadErrors: state.loadErrors,
      saves: state.saves,
      recoverable: state.recoverable,
      eventOrder: state.eventOrder
    };
  }
  function capabilities() {
    check(GoReact.createProvide === createProvide && createProvideSubpath === createProvide, 'root/subpath identity');
    check(asArray('browser')[0] === 'browser', 'pure utility');
    const component = new EventComponent({ eventContext: state });
    const retained = globalThis.__retainedEvent ?? new Event('retained');
    let received;
    component.on('retained', (event) => {
      received = event;
    });
    check(component.notifyEvent(retained) === retained && received === retained, 'existing event identity');
    if (typeof CustomEvent !== 'function') {
      let failed = false;
      try {
        component.notifyEvent('unsupported');
      } catch (error) {
        failed = error instanceof Error;
      }
      check(failed, 'missing CustomEvent failure');
    } else {
      const frame = document.createElement('iframe');
      document.body.append(frame);
      const foreign = new frame.contentWindow.CustomEvent('foreign', { detail: 7 });
      check(component.notifyEvent(foreign) === foreign, 'foreign-realm event identity');
      frame.remove();
    }
    nativeHostContracts();
    const objectRef = { current: null };
    const callback = composeRefs(objectRef);
    const cleanup = callback(retained);
    check(objectRef.current === retained, 'standalone composed ref');
    if (typeof cleanup === 'function') cleanup();
    else callback(null);
    check(objectRef.current === null, 'standalone ref cleanup');
    return true;
  }
  return {
    App,
    state,
    snapshot,
    capabilities,
    mount(mode) {
      nativeFormContracts();
      const container = document.getElementById('app');
      if (mode === 'hydrate')
        root = hydrateRoot(
          container,
          <StrictMode>
            <App />
          </StrictMode>,
          {
            onRecoverableError(error) {
              state.recoverable.push(error.message);
            }
          }
        );
      else {
        root = createRoot(container);
        flushSync(() =>
          root.render(
            <StrictMode>
              <App />
            </StrictMode>
          )
        );
      }
    },
    resolve(key, text) {
      for (const request of state.requests.filter((request) => request.key === key)) request.resolve({ text });
    },
    reject(key, message) {
      for (const request of state.requests.filter((request) => request.key === key)) request.reject(new Error(message));
    },
    saveOld(key) {
      return state.savedCallbacks[key]({ text: 'saved-old' });
    },
    unmount() {
      flushSync(() => root.unmount());
    }
  };
}
function nativeHostContracts() {
  // A native HTMLDDA is not reproducible in jsdom or by spoofing typeof.
  const htmlDda = document.all;
  check(htmlDda !== null && htmlDda !== undefined, 'native HTMLDDA presence');
  const wrapped = asArray(htmlDda);
  check(wrapped.length === 1 && wrapped[0] === htmlDda, 'HTMLDDA scalar preservation');
  const rejected = (operation) => {
    let failure;
    try {
      operation();
    } catch (error) {
      failure = error;
    }
    check(failure instanceof TypeError, 'HTMLDDA invalid callback rejected before invocation');
  };
  rejected(() => composeEventHandlers(htmlDda, undefined));
  rejected(() => composeEventHandlers(undefined, htmlDda));
  rejected(() => composeRefs(htmlDda));
  for (const output of [GoReact.pickElementProps(htmlDda, 'div'), GoReact.pickValidDomProps(htmlDda, 'div')]) {
    check(output !== htmlDda && Object.getPrototypeOf(output) === Object.prototype, 'HTMLDDA props are not nullish');
  }
  const holder = { current: null };
  const ref = composeRefs(holder);
  const cleanup = ref(htmlDda);
  check(holder.current === htmlDda, 'HTMLDDA ref payload is not nullish');
  if (typeof cleanup === 'function') cleanup();
  else ref(null);
  check(holder.current === null, 'HTMLDDA ref cleanup');

  const receiver = document.createElement('section');
  const argument = document.createElement('input');
  const order = [];
  const callback = (name) => {
    const handler = function (event, value) {
      check(this === receiver && event === argument && value === htmlDda, 'handler native receiver and arguments');
      order.push(name);
    };
    Object.defineProperty(handler, 'apply', {
      get() {
        throw new Error('Caller-owned apply must not be read.');
      }
    });
    return handler;
  };
  Reflect.apply(
    composeEventHandlers(callback('consumer'), callback('internal'), { checkDefaultPrevented: false }),
    receiver,
    [argument, htmlDda]
  );
  check(order.join(',') === 'consumer,internal', 'shadowed apply callback order');

  const getter = function () {
    return this.marker;
  };
  Object.defineProperty(getter, 'call', {
    get() {
      throw new Error('Caller-owned call must not be read.');
    }
  });
  for (const propsLevel of [true, false]) {
    const props = { marker: argument };
    const element = { ...React.createElement('span'), props, marker: argument };
    Object.defineProperty(propsLevel ? props : element, 'ref', { get: getter });
    check(GoReact.getElementPropValue(element, 'ref') === argument, 'getter invocation preserves native receiver');
  }
  for (const [first, second, equal] of [
    [new Date(1), new Date(2), new Date(1)],
    [new Map([['key', 1]]), new Map([['key', 2]]), new Map([['key', 1]])],
    [new Set([1]), new Set([2]), new Set([1])]
  ]) {
    const element = React.createElement('span', { value: first });
    check(GoReact.findElementsByProps([element], { value: second }).length === 0, 'native prop contents differ');
    check(first !== equal, 'distinct native positive fixture');
    check(GoReact.findElementsByProps([element], { value: equal })[0] === element, 'equal native prop contents');
  }
}
function nativeFormContracts() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const submitters = [];
  const tree = (enabled) => (
    <>
      <form
        id="native-form-owner"
        onSubmit={(event) => {
          event.preventDefault();
          submitters.push(event.nativeEvent.submitter);
        }}
      >
        <input name="inside" defaultValue="value" />
      </form>
      {['button', 'input'].map((tag) => (
        <Container
          key={tag}
          as={tag}
          type="submit"
          data-native={tag}
          form="native-form-owner"
          formAction="/native-preview"
          formMethod="post"
          formEncType="multipart/form-data"
          formTarget="_self"
          formNoValidate={enabled}
        />
      ))}
      {['textarea', 'select', 'fieldset', 'object', 'output'].map((tag) => (
        <Container key={tag} as={tag} data-native={tag} form="native-form-owner" />
      ))}
      <Container as="input" data-native="keyboard" inputMode="numeric" enterKeyHint="next" applicationState="private" />
      <Container as="details" data-native="details" open={enabled}>
        <summary>Details</summary>
      </Container>
      <Container as="dialog" data-native="dialog" open={enabled}>
        Dialog
      </Container>
    </>
  );
  try {
    flushSync(() => root.render(tree(true)));
    const form = host.querySelector('form');
    for (const tag of ['button', 'input', 'textarea', 'select', 'fieldset', 'object', 'output']) {
      const control = host.querySelector('[data-native="' + tag + '"]');
      check(control.form === form, tag + ' external native form association');
    }
    for (const tag of ['button', 'input']) {
      const submitter = host.querySelector('[data-native="' + tag + '"]');
      check(new URL(submitter.formAction).pathname === '/native-preview', tag + ' action override');
      check(submitter.formMethod === 'post', tag + ' method override');
      check(submitter.formEnctype === 'multipart/form-data', tag + ' encoding override');
      check(submitter.formTarget === '_self' && submitter.formNoValidate, tag + ' target/validation overrides');
      submitter.click();
      check(submitters[submitters.length - 1] === submitter, tag + ' native submit event owner');
    }
    check(submitters.length === 2, 'both native submitters submit their external form');
    const keyboard = host.querySelector('[data-native="keyboard"]');
    check(
      keyboard.getAttribute('inputmode') === 'numeric' && keyboard.getAttribute('enterkeyhint') === 'next',
      'native keyboard hint attributes'
    );
    // Some desktop engines retain enterkeyhint without exposing its IDL property.
    if ('inputMode' in keyboard) check(keyboard.inputMode === 'numeric', 'native inputMode reflection');
    if ('enterKeyHint' in keyboard) check(keyboard.enterKeyHint === 'next', 'native enterKeyHint reflection');
    check(!keyboard.hasAttribute('applicationState'), 'application-only props stay filtered');
    for (const tag of ['details', 'dialog'])
      check(host.querySelector('[data-native="' + tag + '"]').open, tag + ' opens');
    flushSync(() => root.render(tree(false)));
    for (const tag of ['button', 'input'])
      check(!host.querySelector('[data-native="' + tag + '"]').formNoValidate, tag + ' clears validation override');
    for (const tag of ['details', 'dialog'])
      check(!host.querySelector('[data-native="' + tag + '"]').open, tag + ' closes');
  } finally {
    flushSync(() => root.unmount());
    host.remove();
  }
}

function check(condition, message) {
  if (!condition) throw new Error('Browser contract failed: ' + message);
}
if (typeof window !== 'undefined') window.goReactFixture = createFixture();
