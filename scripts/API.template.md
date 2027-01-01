# Go React API

[← Back to README](../README.md)

Version [{{VERSION}}](../CHANGELOG.md)

See [installation and runtime support](../README.md#runtime-support) before choosing an entry point. Names such as `ReactNode` and `ElementLike` describe runtime values. The package ships without TypeScript declarations. An `ElementLike` is a structural node with an object-valued `props` field and optional `type` and `key` fields.

## Contents

{{API_TOC}}

## API summary

The package has {{API_COUNT}} named exports. Its default export is the same API object as `require('go-react')`. This reference also covers the methods on component instances, the functions returned by factories and the override map. See [Usage](../README.md#usage) for importing a component or helper.

{{REFERENCE_SUMMARY}}

<!-- api: {"name":"EventComponent","signature":"new EventComponent(props)","group":"Components","type":"EventComponent","returns":"The constructed instance exposes event methods. Subclasses supply their own render output.","root":true} -->

### `new EventComponent(props)`

Creates a base React component with lifecycle notifications and an event emitter.

Extend `React.Component` through this class and implement `render()` in your subclass. The base class has no UI of its own.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `props.eventContext?` | `object` | Optional event context. If omitted or `undefined`, `getEventContext()` uses the instance's current React context. |
| 2 | `props.onMount?` | `function` | Receives `(event, context)` after mounting. |
| 3 | `props.onUpdate?` | `function` | Receives `(event, context)` after updates. |
| 4 | `props.onUnmount?` | `function` | Receives `(event, context)` during unmounting. |

Mount/unmount events include `event.detail.target`. Update events also include `props`, `state`, `prevProps`, `prevState`, and `snapshot` in `event.detail`.

**Returns**

**`EventComponent`**. The constructed instance is returned immediately, with the event methods below. A mounted subclass is available through its React ref. Its `render()` supplies the UI.

**Errors**

String event creation requires `CustomEvent`. Listener and callback errors propagate. Unhandled `error` events follow the EventEmitter contract.

**Examples**

```jsx
import { EventComponent } from 'go-react';

class Status extends EventComponent {
  render() {
    return <span>{this.props.label}</span>;
  }
}

const view = (
  <Status
    label="Ready"
    eventContext={{ area: 'editor' }}
    onUpdate={(event, context) => {
      console.log(event.detail.prevProps.label, event.detail.props.label, context.area);
    }}
  />
);
```

#### Event methods

| ID | Method | Parameters | Returns | Behaviour |
| --- | --- | --- | --- | --- |
| 1 | `on(eventType, handler)` | String. `(event, context) => void` | The instance | Registers a listener. |
| 2 | `off(eventType, handler)` | The same event type and handler reference | The instance | Removes that listener. |
| 3 | `once(eventType, handler)` | String. `(event, context) => void` | The instance | Registers a listener for at most one notification. |
| 4 | `notifyEvent(event, eventOptions?, callback?)` | An event type string or existing Event. CustomEvent options. Optional `(event, context) => void` | The created or original event | Calls listeners first, then the optional callback. |
| 5 | `getEventContext()` | None | The resolved context | Reads the context used for the current event. |

```javascript
import { EventComponent } from 'go-react';

// A standalone instance is sufficient when demonstrating the event methods.
const component = new EventComponent({ eventContext: { editor: 'notes' } });
const handleChange = (event, context) => console.log(event.detail.value, context.editor);

component.on('change', handleChange);
component.once('change', () => console.log('First change'));

const event = component.notifyEvent('change', {
  detail: { value: 'Hello' },
  cancelable: true
});

component.off('change', handleChange);
component.getEventContext();   // => { editor: 'notes' }
component.notifyEvent(event);  // Reuses this exact Event object.
```

Notifications use the component’s own emitter. Setting `bubbles` has no effect on the DOM. Listener/callback exceptions propagate. The underlying `EventEmitter` reserves the name `'error'`. Register an `'error'` listener before emitting it. Existing events from other browser realms are preserved. Subclasses overriding lifecycle methods must call the corresponding `super` method to retain notifications.

---

<!-- api: {"name":"Container","signature":"Container(props)","group":"Components","type":"ReactNode","returns":"The configured root contains its children. Refs receive the Container instance.","root":true} -->

### `Container(props)`

Renders a configurable root and exposes helpers for inspecting supplied children.

`Container` extends `EventComponent`. Its ref exposes the child lookup methods.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `as?` | `string \| React.ElementType` | `'div'` | Host element, custom component, or `React.Fragment`. |
| 2 | `children` | `ReactNode` | — | Content rendered inside the root. |
| 3 | `rootProps?` | `object \| function` | — | Additional root props, or a zero-argument function returning them. |

Other props are filtered for host elements and forwarded unchanged to custom components. Directly supplied defined props override `rootProps`.

`onMount`, `onUpdate`, `onUnmount`, and `eventContext` use the `EventComponent` contract. They are not sent to host elements.

For host elements, `rootProps` is an explicit unfiltered escape hatch, except for Container lifecycle/context props. It is **not a security sanitiser**. Fragment roots receive children only. `rootProps` is not evaluated or forwarded for them.

**Returns**

**ReactNode** containing the configured root and children. The ref points to the **Container instance**, not its host DOM node.

**Errors**

A throwing `rootProps` function propagates its error. Host prop filtering is not a safety validator.

**Examples**

```jsx
import React from 'react';
import { Container } from 'go-react';

const containerRef = React.createRef();
const view = (
  <Container
    ref={containerRef}
    as="section"
    id="account"
    rootProps={() => ({ 'aria-label': 'Account details' })}
    onMount={(event) => console.log(event.detail.target.getChildren())}
  >
    <input key="name" id="name" defaultValue="Michael" />
    <button key="save" id="save">
      Save
    </button>
  </Container>
);
```

#### Native form controls

Form controls can refer to a form elsewhere in the document. `Container` forwards that association and the submitter's overrides. React and the browser interpret their values. Keyboard hints are forwarded too.

```jsx
import { Container } from 'go-react';

const view = (
  <>
    <form id="profile" action="/save">
      <Container as="input" name="code" aria-label="Code" inputMode="numeric" enterKeyHint="next" />
    </form>
    <Container as="button" type="submit" form="profile" formAction="/preview" formMethod="post">
      Preview
    </Container>
  </>
);
// Preview submits the associated form to /preview using POST.
```

#### Child-access methods

| ID | Method | Returns | Behaviour |
| --- | --- | --- | --- |
| 1 | `getChildAt(index)` | Child value or `undefined` | Indexes `asArray(children)`. A single element/text value is at index `0`. |
| 2 | `getChildByKey(key)` | First matching element or `undefined` | Strictly compares the original React key. |
| 3 | `getChildById(id)` | First matching element or `undefined` | Strictly compares `props.id`. |
| 4 | `getChildrenByType(type)` | Array of matching elements | Compares exact component/host type identity. |
| 5 | `getChildren()` | Array | Returns `asArray(children)` without flattening or rewriting keys. |

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });

container.getChildAt(0) === child;           // => true
container.getChildByKey('name') === child;   // => true
container.getChildById('name') === child;    // => true
container.getChildrenByType('input');        // => [child]
container.getChildren();                     // => [child]
```

The key/id/type searches treat arrays and iterables as transparent containers, but do not enter descendants' `props.children`. Indexing/getChildren retain the one-level `asArray` contract. All EventComponent event methods are inherited.

---

<!-- api: {"name":"FilteredChildren","signature":"FilteredChildren(props)","group":"Components","type":"ReactNode","returns":"Unfiltered children pass through. Rejected array positions or scalars become null.","root":true} -->

### `FilteredChildren(props)`

Filters one-level children while preserving surviving positions, keys and identities.

Each child must pass all supplied filters. With no filters, the component returns `children` unchanged.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `children` | `ReactNode` | The supplied children. |
| 2 | `filter?` | `function` | `(child, originalIndex) => boolean`. Runs first. |
| 3 | `filterByType?` | `string \| React.ElementType` | Matches element `.type`. For non-elements it matches JavaScript `typeof` (for example `'string'`). |
| 4 | `filterByProps?` | `object \| function` | Deep-equality prop requirements, or `(childProps, originalIndex) => boolean`. Prop filtering only applies to valid React elements. Primitive/null children are excluded from that stage. |

**Returns**

**ReactNode**. With no filters, children pass through unchanged. Active filters examine only the original one-level entries. Nested arrays are not flattened. Array entries that fail a filter become `null` placeholders rather than being removed from the array. Surviving children therefore retain their original structural positions, raw keys, DOM identity and local state across filter changes. Sparse arrays retain their holes. Scalar children are not wrapped in an extra array. A rejected scalar renders `null`. Nullish scalar children do not invoke predicates.

**Errors**

Predicate and prop-filter errors propagate. A rejected child is ordinary output, not an error.

**Examples**

```jsx
import { FilteredChildren } from 'go-react';

const view = (
  <FilteredChildren filterByType="span" filterByProps={{ title: 'active' }}>
    {false}
    <span title="active">Kept</span>
    <span title="inactive">Removed</span>
    <strong title="active">Wrong type</strong>
  </FilteredChildren>
);
// Renders only <span title="active">Kept</span>.
```

```jsx
import { FilteredChildren } from 'go-react';

const view = (
  <FilteredChildren filter={(child, index) => index < 2}>
    <span>First</span>
    <span>Second</span>
    <span>Third</span>
  </FilteredChildren>
);
```

Use stable keys when the caller inserts, removes or reorders list items.

```jsx
import { FilteredChildren } from 'go-react';

function EditableFields({ fields }) {
  return (
    <FilteredChildren filterByProps={{ 'data-visible': true }}>
      {fields.map((field) => (
        <input
          key={field.id}
          name={field.id}
          aria-label={field.label}
          data-visible={field.visible}
          defaultValue={field.value}
        />
      ))}
    </FilteredChildren>
  );
}

const fields = [
  { id: 'given', label: 'Given name', value: 'Ada', visible: true },
  { id: 'family', label: 'Family name', value: 'Lovelace', visible: true }
];
const view = <EditableFields fields={fields} />;
```

Predicate indices refer to original input positions. Object filters support null-prototype dictionaries, and special `key`/`ref` fields are read without React warning getters. Object-form prop requirements use the same [native-value equality policy](#findelementsbypropselements-props-options) as `findElementsByProps`. A child that is actually filtered out unmounts: showing it again creates fresh state. This component does not cache hidden children. Stable keys are still required when the caller changes the membership or order of a data-driven list. Positional preservation inside this filter is not a replacement for caller-supplied identity.

---

<!-- api: {"name":"DynamicComponent","signature":"DynamicComponent(props)","group":"Components","type":"ReactNode","returns":"The render callback supplies output, or the component renders null when it is absent.","root":true} -->

### `DynamicComponent(props)`

Renders local state and registers its instance with an external controller.

The component inherits lifecycle events from `EventComponent`.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `initialState?` | `object` | Shallow-copied once when an instance is constructed. Later changes to this prop do not reset state. |
| 2 | `render?` | `function` | `(state, props) => ReactNode`. If absent, the component renders `null`. This is a hook-free render callback, not a React component definition. |
| 3 | `controller?` | `object` | Optional object with `setComponent(instance)`. It should return an ownership-aware disposer, or accept `setComponent(null)` for cleanup. |

EventComponent lifecycle callbacks/context are supported.

**Returns**

**ReactNode** from the render callback. Registration occurs on mount and controller-identity changes, not every rerender. Replacements release the previous registration. Unmount releases the current one. Latest registration wins when controllers are shared. Older owners are not automatically restored. Returned disposers must release only their own resources and must not clear a newer owner.

**Errors**

Controller setter and disposer errors propagate. Bookkeeping rollback cannot undo mutations made inside a throwing setter.

**Examples**

```jsx
import { DynamicComponent } from 'go-react';

let activeComponent = null;
const controller = {
  setComponent(component) {
    activeComponent = component;
    return () => {
      if (activeComponent === component) activeComponent = null;
    };
  },
  show(message) {
    activeComponent?.setState({ message });
  }
};

const view = (
  <DynamicComponent
    controller={controller}
    initialState={{ message: 'Ready' }}
    render={(state) => <output>{state.message}</output>}
  />
);

// Inspect the instance after mounting view.
controller.show('Updated from the controller');
```

If a successor's `setComponent(instance)` throws before accepting it, the previous live registration remains eligible for cleanup. A failed attempt does not overwrite a newer successful reentrant registration or restore a predecessor that has already released itself. The original thrown value is propagated. This rolls back the library's bookkeeping, not arbitrary mutations inside the controller: a setter that mutates external state before throwing must undo those mutations itself. Successful replacement/unmount still does not restore older owners.

`registerController(controller)` and `releaseController()` are lifecycle implementation methods, not application commands. Use the controller to call React's `setState` on the registered instance. Subclasses overriding lifecycle methods must preserve the `super` calls.

---

<!-- api: {"name":"ErrorBoundary","signature":"ErrorBoundary(props)","group":"Components","type":"ReactNode","returns":"Healthy children render normally. Caught errors select the configured fallback.","root":true} -->

### `ErrorBoundary(props)`

Renders fallback UI when a descendant fails and supports explicit recovery.

This `EventComponent` subclass adds a `catch` notification and a [reset method](#errorboundaryreset).

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `children` | `ReactNode` | Descendant content. |
| 2 | `fallback?` | `ReactNode \| function` | Static fallback or hook-free `({ error, reset }) => ReactNode`. Defaults to empty output after an error. |
| 3 | `onCatch?` | `function` | `(event, context) => void`. `event.detail` contains `target`, `error`, and React's `errorInfo`. |
| 4 | `FallbackComponent?` | `React.ElementType` | A component receiving `{ error, reset }`. Rendered through React, so it may use hooks. Takes precedence over `fallback` when both are supplied. |
| 5 | `resetKeys?` | `Array \| null \| undefined` | Optional immutable keys. Changes detected by length and per-position `Object.is` retry an already-errored boundary. Sparse positions behave as `undefined`. Absent/nullish keys and `[]` are equivalent. Invalid non-array values throw. |
| 6 | `onReset?` | `function` | Runs before clearing a caught error. Receives `{ reason: 'imperative', error }` for manual reset, or `{ reason: 'keys', error, previous, next }` for changed keys. The `previous`/`next` fields are the supplied arrays or nullish values, not normalised copies. |

EventComponent lifecycle callbacks/context are also supported.

**Returns**

**ReactNode** for normal children or fallback. Call **`reset()`** on the boundary ref, or the fallback's `reset` callback, to clear its error state. Correct the underlying failure before retrying. Otherwise it is caught again. Changing the boundary's React key also creates a fresh instance.

**Errors**

Invalid non-array `resetKeys` throws `TypeError`. Exceptions from `onReset`, its own fallback and asynchronous work are not silently recovered.

**Examples**

```jsx
import { ErrorBoundary } from 'go-react';

function Profile() {
  return <span>Profile</span>;
}

const view = (
  <ErrorBoundary
    onCatch={(event) => console.error(event.detail.error, event.detail.errorInfo)}
    fallback={({ error, reset }) => (
      <section role="alert">
        <p>{error?.message ?? 'Something went wrong.'}</p>
        <button onClick={reset}>Try again</button>
      </section>
    )}
  >
    <Profile />
  </ErrorBoundary>
);
```

It catches descendant render/constructor/lifecycle failures and synchronous failures while React executes descendant effects. It does not catch later asynchronous failures, ordinary event-handler exceptions, server-rendering errors, or errors thrown by its own fallback. `onCatch` is for reporting. Throwing there can reach an outer boundary.

Manual reset is a no-op while the boundary is healthy. Changing `resetKeys` does not reset a healthy subtree's state. A failure first caught on the same render that changed the keys is not immediately retried. Another key change or manual reset is required. Replace key arrays instead of mutating them in place. If `onReset` throws, the exception propagates and the boundary is not silently cleared.

```jsx
import React from 'react';
import { ErrorBoundary } from 'go-react';

function DocumentError({ error, reset }) {
  const [showDetails, setShowDetails] = React.useState(false);
  return (
    <section role="alert">
      <button onClick={() => setShowDetails((value) => !value)}>Details</button>
      {showDetails && <p>{error.message}</p>}
      <button onClick={reset}>Retry</button>
    </section>
  );
}

function Document({ broken }) {
  if (broken) throw new Error('Document could not be rendered');
  return <p>Document ready</p>;
}

function DocumentPanel({ documentId, broken }) {
  return (
    <ErrorBoundary resetKeys={[documentId]} FallbackComponent={DocumentError}>
      <Document broken={broken} />
    </ErrorBoundary>
  );
}

const view = <DocumentPanel documentId="first" broken />;
// Rendering DocumentPanel with a new documentId and broken={false} recovers.
```

---

<!-- api: {"name":"createEnhancer","signature":"createEnhancer(config?)","group":"Composition","type":"Function","returns":"Calling the returned factory creates an enhanced component type.","call":"withEnhancement(Component, key?, options?) => React.ElementType","root":true} -->

### `createEnhancer(config?)`

Creates a wrapper factory that formats component props, children and output.

Configure optional source lookup and subscription callbacks once, then reuse the returned wrapper factory.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `config?` | `object` | `{}` | Factory configuration. Omission selects the property defaults below. |

**Configuration properties and wrapper arguments**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `config.context?` | `any` | — | Static enhancement registry or React context object. |
| 2 | `config.sourceType?` | `'auto' \| 'static' \| 'context'` | `'auto'` | Explicit static mode does not inspect the source. Explicit context mode validates it. Auto mode recognises the React 18/19 context brand for compatibility. |
| 3 | `config.lookup?` | `function \| null` | — | `(source, key, enhancementContext) => enhancement`. The default reads own registry properties. A directly supplied function key is treated as an enhancement callback. With `lookup: null`, the key itself is the enhancement. |
| 4 | `config.formatProps?` | `function \| null` | — | `(props, enhancementContext) => props`. Defaults to the merge policy below. |
| 5 | `config.formatChildren?` | `function \| null` | — | `(originalChildren, enhancementContext) => children`. Defaults to optional child-prop injection. It receives the original children, not children produced by `formatProps`. Set it to `null` when `formatProps` owns children completely. |
| 6 | `config.formatOutput?` | `function \| null` | — | `(renderedElement, enhancementContext) => ReactNode`. The default applies a function enhancement, then `options.decorate`. |
| 7 | `config.setup?` | `function` | — | `(enhancementContext) => disposer?`. Runs on mount and source-identity changes. |
| 8 | `config.cleanup?` | `function` | — | `(enhancementContext) => void`. Runs after the optional disposer on replacement/unmount, with the same setup snapshot. |
| 9 | `config.forwardRef?` | `boolean` | `false` | Forwards the caller ref. See [wrapper refs](#wrapper-refs). |
| 10 | `Component` | `React.ElementType` | — | Wrapped component. |
| 11 | `key?` | `any` | — | Registry key, direct render callback, or direct enhancement when lookup is disabled. |
| 12 | `options?` | `object` | — | Per-wrapper settings: `defaultProps`, `forcedProps`, `defaultChildProps`, `forcedChildProps`, and `decorate`. |

Each prop source can be an object or `(originalProps, enhancementContext) => object`. The same fields can be supplied on an enhancement object, except `decorate`, which is read from `options`.

The following list shows the merge order from lowest to highest precedence.

```text
options.defaultProps → enhancement.defaultProps → caller props
  → enhancement.forcedProps → options.forcedProps
```

Child props use the corresponding `*ChildProps` fields and the child's original props. Merges are shallow: later **defined** values win. `undefined` does not erase defaults, but `null`, `false`, `0`, and `''` do. Input objects are not mutated. Child keys are preserved, nested arrays retain their structure, and fragments/non-elements are not prop-injection targets. Callers still provide list keys.

**Returns**

**a factory producing enhanced React component types**. Create wrappers outside render to preserve their component identity. Wrappers receive `Enhanced(ComponentName)` display names.

**Errors**

Invalid context-mode sources and non-boolean `forwardRef` settings throw. Lookup, formatting and lifecycle callback errors propagate.

**Examples**

```jsx
import { createEnhancer } from 'go-react';

const withTheme = createEnhancer({
  context: { primary: { defaultProps: { className: 'primary-button' } } }
});

const Button = ({ children, ...props }) => <button {...props}>{children}</button>;
const PrimaryButton = withTheme(Button, 'primary', {
  forcedProps: { type: 'button' }
});

const view = <PrimaryButton>Save</PrimaryButton>;
```

```jsx
import { createEnhancer } from 'go-react';

const registry = new Map([
  [
    'framed',
    (Component, props) => (
      <section className="frame">
        <Component {...props} />
      </section>
    )
  ]
]);
const enhance = createEnhancer({ context: registry, lookup: (source, key) => source.get(key) });
const FramedText = enhance(({ children }) => <span>{children}</span>, 'framed');
const view = <FramedText>Important</FramedText>;
```

A function enhancement has signature **`(Component, formattedProps, enhancementContext) => ReactNode`**. Its formatted props include the effective target ref when present. It is a synchronous, hook-free render callback, not an HOC factory. Render a separate React component inside it when hooks are needed. Custom `formatOutput` owns its complete output policy and does not implicitly execute function enhancements or `options.decorate`.

The context contains `context`, `lookup`, `formatProps`, `formatChildren`, `formatOutput`, `key`, lazy `enhancement`, `options`, `Wrapper`, `Component`, caller `props` without the ref, separate `ref`, and stable `forceUpdate`. Enhancement lookup is cached for that render only. Setup does not rerun for ordinary prop changes. Its cleanup receives the corresponding original setup snapshot. These callbacks do not provide a concurrent external-store protocol. Use a dedicated `useSyncExternalStore` integration for that requirement.

`enhancementContext.Wrapper` is exactly the component type returned by the factory, with or without `forwardRef`. Lookup, formatting, setup, disposer and cleanup callbacks all observe that same public identity. It is not the private render function passed to `React.forwardRef`.

---

<!-- api: {"name":"createInjector","signature":"createInjector(config?)","group":"Composition","type":"Function","returns":"Calling the returned factory creates an injected component type.","call":"inject(Component, keysOrOptions?, mapper?, metadata?) => React.ElementType","root":true} -->

### `createInjector(config?)`

Creates a wrapper factory that injects selected values or a whole source.

The source can be a static value or a React context.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `config?` | `object` | `{}` | Factory configuration. Omission selects the property defaults below. |

**Configuration properties and wrapper arguments**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `config.dataSource?` | `any` | — | Static source or React context. |
| 2 | `config.sourceType?` | `'auto' \| 'static' \| 'context'` | `'auto'` | Same source interpretation as `createEnhancer`. |
| 3 | `config.get?` | `function` | — | `(source, key, injectionContext) => value`. Defaults to `source?.[key]`. |
| 4 | `config.map?` | `function` | — | `(retrievedValues, injectionContext) => props`. A configured global map takes precedence over the per-wrapper mapper. |
| 5 | `config.overrideUserProps?` | `boolean \| object` | `false` | False lets defined caller props win. True lets defined injected values win. An object sets an own-key override policy per prop. |
| 6 | `config.setup?` | `function` | — | `(injectionContext) => disposer?`. Runs on mount and source-identity changes. |
| 7 | `config.cleanup?` | `function` | — | `(injectionContext) => void`. Runs after the disposer on replacement/unmount with the setup snapshot. |
| 8 | `config.forwardRef?` | `boolean` | `false` | Forwards the caller ref. See [wrapper refs](#wrapper-refs). |
| 9 | `Component` | `React.ElementType` | — | Wrapped component. |
| 10 | `keys?` | `string[] \| string` | — | An array selects named values. A string names the destination prop for the **entire source** when no mapper is supplied. Omitting keys retrieves no automatic values. |
| 11 | `mapper?` | `function` | — | Per-wrapper `(retrievedValues, injectionContext) => props` used when global `map` is absent. |
| 12 | `options?` | `any` | — | Custom wrapper metadata exposed through `injectionContext.options`. It has no built-in override behaviour. |

Array selection passes an object of selected names/values to a mapper. String selection passes the original whole source to a mapper—not an already-wrapped destination object. A mapper may return `null`/`undefined` to inject nothing. Merging follows the same shallow, defined-value policy as `createEnhancer`.

**Returns**

**a factory producing injected React component types**. Define wrappers outside render. Wrappers receive descriptive `Injected(ComponentName)` display names.

**Errors**

Invalid factory callbacks, ref settings or override policies throw `TypeError` at factory creation. Invalid wrapper options, selections and mappers throw `TypeError` at wrapper creation. Retrieval, mapping and lifecycle callback errors propagate.

**Examples**

```jsx
import { createInjector } from 'go-react';

const inject = createInjector({ dataSource: { greeting: 'Hello', name: 'Michael' } });
const Greeting = inject(
  ({ greeting, name }) => (
    <span>
      {greeting}, {name}
    </span>
  ),
  ['greeting', 'name']
);
const view = <Greeting name="Guest" />; // Caller wins: "Hello, Guest".
```

```jsx
import React from 'react';
import { createInjector } from 'go-react';

const AccountContext = React.createContext(null);
const inject = createInjector({ dataSource: AccountContext });
const AccountName = inject(({ account }) => <span>{account?.name}</span>, 'account');

const view = (
  <AccountContext.Provider value={{ name: 'Michael' }}>
    <AccountName />
  </AccountContext.Provider>
);
```

```jsx
import { createInjector } from 'go-react';

const inject = createInjector({
  dataSource: new Map([['name', 'Michael']]),
  get: (source, key) => source.get(key),
  overrideUserProps: { label: true }
});
const Label = inject(({ label }) => <span>{label}</span>, ['name'],
  ({ name }) => ({ label: `Hello, ${name}` }));
const view = <Label label="Caller value" />;   // => "Hello, Michael"
```

The injection context contains `dataSource`, `get`, `map`, `keys`, `mapper`, `options`, `Wrapper`, `Component`, caller `props` without the ref, separate `ref`, and stable `forceUpdate`. Setup is source-scoped, not an every-render callback. A changed source releases the previous subscription before the replacement is installed. As with the enhancer, subscription hooks are not a `useSyncExternalStore` adapter.

#### Object-form configuration

Use `inject(View, ['title'])` to select one dependency and `inject(View, { as: 'services' })` for the whole source. The shorthand `inject(View, 'services')` also passes the whole source. Both `inject` and `provide` copy selection arrays at wrapper creation. Every entry must be a string. Sparse arrays and explicit `undefined` entries throw.

The object form accepts the following options.

1. `select` **string[]** Select named values using the same rules as a positional array.
2. `as` **string** Destination prop for the entire source. Mutually exclusive with `select`. With a mapper, the mapper receives the original entire source.
3. `map` **function | null | undefined** Local mapper. As in the positional API, a configured global `config.map` takes precedence. This is not an extra transformation stage after the global mapper.
4. `overrideUserProps` **boolean | object** An explicit wrapper policy replaces the factory policy, even when set to `false`. A policy object forces defined injected values only for its own truthy flags. Other props keep caller precedence. Strings, arrays and `null` are invalid policies.
5. `forwardRef` **boolean** Optional per-wrapper override of the factory's ref policy.
6. `metadata` **any** Application metadata, available as `injectionContext.options` to keep existing integrations compatible. It is not spread onto the component.

Without `select` or `as`, no automatic values are retrieved, exactly as when positional keys are omitted. An empty selection yields an empty object. Nullish map results inject nothing. Do not mix the object form with the positional third/fourth arguments. Ambiguous selections, unknown option names and invalid option types throw at wrapper creation. The wrapper retains the original metadata, policy objects and callbacks.

```jsx
import { createInjector } from 'go-react';

const inject = createInjector({ dataSource: { name: 'Ada', accountId: 'A-1' } });
const Name = inject(({ label }) => <span>{label}</span>, {
  select: ['name'],
  map: ({ name }) => ({ label: `Hello, ${name}` }),
  metadata: { area: 'account' }
});
const view = <Name />; // Renders "Hello, Ada".
```

```jsx
import { createInjector } from 'go-react';

const source = { name: 'Ada', accountId: 'A-1' };
const inject = createInjector({ dataSource: source });
const Account = inject(({ account }) => <span>{account.accountId}</span>, {
  as: 'account'
});
const view = <Account />; // Renders "A-1"; account is the original source.
```

`injectionContext.Wrapper` is exactly the returned public component type, including when ref forwarding is selected by either factory configuration or the object-form overload. Retrieval, mapping, setup, disposer and cleanup callbacks all receive this identity.

---

<!-- api: {"name":"createProvide","signature":"createProvide(options?)","group":"Composition","type":"Function","returns":"Calling provide creates an injected component. Its overrides map configures later renders.","call":"provide(Component, keysOrOptions?, mapper?, metadata?) => React.ElementType","root":true} -->

### `createProvide(options?)`

Creates an application injection helper with resolver lookup and component overrides.

Built on [createInjector](#createinjectorconfig), `createProvide` forwards refs by default. You can import it from the package root or `go-react/createProvide`.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `options?` | `object` | `{}` | Factory configuration. Omitted or undefined properties use the defaults below. |

**Configuration properties**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `options.dataSource?` | `any` | `undefined` | Static source or React context. Stays owned by the application. |
| 2 | `options.sourceType?` | `'auto' \| 'static' \| 'context'` | `'auto'` | `'auto'` (default), `'static'`, or `'context'`, with the injector's existing validation. |
| 3 | `options.get?` | `Function` | Resolver or property lookup | `(source, key, context) => value`. Defaults to calling a callable `source.resolve(key)` with the original receiver, otherwise `source?.[key]`. A resolver returning `undefined` does not fall back to a property. Function-valued dependencies are returned as data. |
| 4 | `options.map?` | `Function` | Local mapper or whole-source alias | `(values, context) => props`. Defaults to calling the local mapper, aliasing an unmapped whole source, or returning selected values unchanged. A custom factory map replaces this step and takes precedence over the local mapper. It may explicitly call `context.mapper`. |
| 5 | `options.overrideUserProps?` | `boolean \| object` | `false` | With `false`, defined caller props win. With `true`, defined injected props win. A per-property object forces only its own truthy keys. |
| 6 | `options.forwardRef?` | `boolean` | `true` | `true` (default): forwards refs to a ref-capable component. Supports the injector's factory and per-wrapper opt-out. |
| 7 | `options.setup?` | `Function` | `undefined` | `(context) => disposer?`. Runs on mount and source identity changes. |
| 8 | `options.cleanup?` | `Function` | `undefined` | `(context) => void`. Runs after the disposer on replacement/unmount with the same setup snapshot. |

Omitted/`undefined` options use defaults. Options must be a non-null, non-array object. Supplied `get`, `map`, `setup`, and `cleanup` must be functions or `undefined`. Invalid values (including `null` callbacks) throw a descriptive `TypeError`.

`provide` accepts the injector's positional and object forms. It copies and validates dependency arrays at wrapper creation. An empty array passes `{}` to a mapper. Omitted selection passes `undefined`. The alias `{ as: 'services' }` or the string shorthand `'services'` selects the **entire source**, preserving its identity and falsy values. Without a mapper, that source becomes the `services` prop. With a mapper, the mapper receives the original source. `['services']` instead resolves the dependency named `services`.

Object-form `select`, `as`, `map`, per-wrapper `overrideUserProps`/`forwardRef`, and `metadata` follow the [injector's validation](#object-form-configuration). Do not mix object configuration with positional third/fourth arguments. Metadata is `context.options`, not component props. Callbacks receive the injector context, including original `Component`, returned public `Wrapper`, caller `props`, `ref`, `keys`, and stable `forceUpdate`.

**Returns**

**`Function`** — `provide(Component, keysOrOptions?, mapper?, metadata?) => React.ElementType`. The helper wraps components and owns the mutable `overrides` map.

**Errors**

Invalid options, callbacks, selections and override policies throw `TypeError`. Resolver, mapper, override and lifecycle errors propagate unchanged.

**Examples**

Create the helper once and define each wrapper outside render.

```jsx
import { createProvide } from 'go-react';

const provide = createProvide({ dataSource: { dep1: 'Hello', dep2: 'Ada' } });
export function MyReactComponent({ dep1, dep2 }) {
  return <span>{dep1}, {dep2}</span>;
}
export const ProvidedComponent = provide(MyReactComponent, ['dep1', 'dep2']);
const view = <ProvidedComponent />;                      // => "Hello, Ada"
```

Keep the unwrapped UI independently accessible. Tests and stories can render `AccountSummary` through its props without a registry or store. Test mapping and subscriptions through `ProvidedAccountSummary` separately. Export naming can follow the consuming project's convention.

```jsx
import React from 'react';
import { createProvide } from 'go-react';

const AppContext = React.createContext(null);
const provide = createProvide({ dataSource: AppContext });
const dependencies = { state: { account: { name: 'Ada' } } };
const registry = {
  resolve(key) {
    return dependencies[key];
  }
};

export function AccountSummary({ account }) {
  return <p>{account.name}</p>;
}
export const ProvidedAccountSummary = provide(AccountSummary, ['state'], ({ state }) => ({ account: state.account }));
const view = (
  <AppContext.Provider value={registry}>
    <ProvidedAccountSummary />
  </AppContext.Provider>
);
```

Use a whole-source alias to pass the registry through without resolving individual entries.

```jsx
import { createProvide } from 'go-react';

const source = { greeting: 'Hello' };
const provide = createProvide({ dataSource: source });
const Services = provide(({ services }) => <span>{services.greeting}</span>, 'services');
const ExplicitServices = provide(({ services }) => <span>{services.greeting}</span>, { as: 'services' });
const view = <Services />; // services === source; renders "Hello".
const explicitView = <ExplicitServices />;
```

The map is keyed by the **original component**, shared by all of its wrappers from this factory. Set an object or a synchronous `(context) => props` factory. Inspect with `provide.overrides.get(Component)` and remove with `provide.overrides.delete(Component)`. Function-valued props remain data. Falsy entries/results mean no override. The `overrides` property is enumerable, non-writable and non-configurable. Entries remain mutable.

```jsx
import { createProvide } from 'go-react';

const provide = createProvide({ dataSource: { label: 'Live' } });
function Label({ label }) { return <span>{label}</span>; }
const ProvidedLabel = provide(Label, ['label']);
provide.overrides.set(Label, context => ({ label: context.props.previewLabel }));
const view = <ProvidedLabel previewLabel="Preview" />;   // => "Preview"
```

#### Application subscription adapter

For changing external state, subscribe in an application-owned [`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore) bridge and provide its snapshot through Context. A `setup` listener runs after rendering and can miss an update before it subscribes. It is not an external-store consistency contract.

```jsx
import React, { createContext, useSyncExternalStore } from 'react';
import { createProvide } from 'go-react';

const SnapshotContext = createContext(null);
const provide = createProvide({ dataSource: SnapshotContext, sourceType: 'context' });

function createStateStore(initialState) {
  let snapshot = { state: initialState };
  const serverSnapshot = snapshot;
  const listeners = new Set();
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => serverSnapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setState(state) {
      if (Object.is(state, snapshot.state)) return;
      snapshot = { state };
      for (const listener of listeners) listener();
    }
  };
}

function StateProvider({ store, children }) {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return <SnapshotContext.Provider value={snapshot}>{children}</SnapshotContext.Provider>;
}

const store = createStateStore({ label: 'Ready' });
const StateLabel = provide(({ state }) => <span>{state.label}</span>, ['state']);
const view = (
  <StateProvider store={store}>
    <StateLabel />
  </StateProvider>
);
// After mounting, store.setState({ label: 'Updated' }) updates StateLabel.
```

Keep the store and its `subscribe`/snapshot functions stable across renders. Treat state as immutable: replace changed objects instead of mutating a previous snapshot. `getSnapshot()` must return the same cached value until the store changes. Context receives that value, not a mutable registry whose identity stays unchanged. Context updates can rerender every consumer. This recipe does not promise selector-based rerender suppression.

For server rendering, create a separate store for each request. Initialize the browser store from the same serialized initial state used on the server, so `getServerSnapshot()` supplies matching server and hydration content. The example retains that initial snapshot even if the live store changes. Do not share a mutable server store across requests.

Stable service registries can still use synchronous `resolve(key)` lookup. Contexts, store adapters, dependency names and selectors belong in the application. Reserve `setup`/`cleanup` for source-owned resources: the injector disposes the old setup before optional cleanup on source replacement or unmount. Props-only rerenders do not resubscribe, and cleanup retains its setup snapshot.

#### Event subscriptions

For an application that already exposes an event bus, a `setup` callback can listen for notifications and request a render. The following adapter assumes your application exports `AppContext` and its registry resolves both `state` and `eventBus`. The disposer captures the bus that received the original subscription. Use the snapshot approach above when renders must track every store change.

```javascript
import { createProvide } from 'go-react';
import AppContext from '@/contexts/AppContext';

const provide = createProvide({
  dataSource: AppContext,
  setup({ dataSource, keys, forceUpdate }) {
    // This application subscribes only for an explicit state selection.
    if (!Array.isArray(keys) || !keys.includes('state')) return;
    const eventBus = dataSource.resolve('eventBus');
    eventBus.on('stateUpdated', forceUpdate);
    // Release the exact event bus that this setup subscribed to.
    return () => { eventBus.off('stateUpdated', forceUpdate); };
  },
});
export default provide;
```

#### Mapping, merges and limits

Resolution runs first, then configured mapping, then component overrides using `{ ...mappedValues, ...overrideProps }`, then the injector's caller-prop merge. Nullish map results inject nothing unless an override supplies props. Errors propagate unchanged. Overrides cannot bypass missing dependencies or a failing mapper even if they supply every visible UI prop.

| ID | Input under the default policy | Result |
| --- | --- | --- |
| 1 | Caller `{ label: undefined }` | Keeps a defined injected label. |
| 2 | Component override `{ label: undefined }` | Erases the mapped label during spread. Final merging omits it unless the caller supplies a defined label. |
| 3 | Caller `null`, `false`, `0`, or `''` | Wins over the injected value. |

Merges are shallow, preserve input objects, and finally forward only own enumerable string props. They do not broaden dependency tokens or symbol-prop support. See [prototype-named data](#prototype-named-data) for React's top-level `__proto__` limitation. Retain such fields inside an ordinary named data prop or rename them before rendering.

Override mutations do not notify mounted components. A later mapping/render observes them. Each `createProvide()` owns a separate WeakMap, but that map is shared within its factory, not isolated per mounted tree, story, test, or server request. Do not use a shared factory's overrides as request-local state. WeakMap overrides require object/function component identities, not primitive host-tag strings.

`createProvide` uses the injector's lifecycle and resolves dependencies synchronously. It does not implement `useSyncExternalStore`, Suspense, automatic provider disposal, cache invalidation or a separate subscription API.

---

<!-- api: {"name":"createFactory","signature":"createFactory(componentFactories, options?)","group":"Composition","type":"React.ElementType","returns":"The component renders the selected type according to the unknown-variant policy.","root":true} -->

### `createFactory(componentFactories, options?)`

Creates a component that selects a registered type using a variant prop.

The factory looks up variants among the registry’s own properties. You can map props before rendering the selected type.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `componentFactories` | `object` | — | Registered variant types. |
| 2 | `options?` | `object` | `{}` | Factory configuration. Omission selects the property defaults below. |

**Configuration properties and wrapper arguments**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `componentFactories` | `object` | — | Own variant names mapped to host strings, function/class components, memo/forwardRef/lazy component types, or React Fragment/StrictMode/Suspense/Profiler types. Element instances, context/provider objects and arbitrary objects are not registry types. Lazy variants use the caller's Suspense boundary. |
| 2 | `options.variantProp?` | `string` | `'variant'` | Selector prop name. |
| 3 | `options.defaultVariant?` | `string` | `'default'` | Used when the selector is absent or `undefined`, not when it is explicitly `null`. |
| 4 | `options.mapProps?` | `function \| null` | — | `(mergedProps, { variantProp, defaultVariant }) => props`. By default it removes the selector. `null` forwards the selector too. |
| 5 | `options.unknownVariant?` | `'empty' \| 'default' \| 'throw'` | `'empty'` | Missing, inherited and unsupported entries either render nothing, try the configured default once, or throw a `RangeError`. An unavailable/unsupported default under `'default'` still renders nothing. Invalid policies throw at factory creation. |
| 6 | `options.forwardRef?` | `boolean` | `false` | A non-null caller ref overrides a mapped ref when enabled. The selected component must accept the ref. See [wrapper refs](#wrapper-refs). |

**Returns**

**a React component type**, with display name `Factory`. By default an unknown/inherited/unsupported entry renders nothing (`undefined`), preserving the previous unknown-variant policy. Opt into fallback or throwing as needed. On a fallback selection, `mapProps` still receives the original requested selector, not a rewritten default. Variant changes can change component type and reset descendant state. Declare the factory outside render. Invalid registries, map functions and forwarding policies throw during factory creation.

**Errors**

Invalid registries, map functions and forwarding policies throw `TypeError` at creation. Unsupported variants under the `throw` policy throw `RangeError` when rendered.

**Examples**

```jsx
import { createFactory } from 'go-react';

const Alert = createFactory({
  default: ({ children }) => <p>{children}</p>,
  warning: ({ children }) => <p role="alert">{children}</p>
});

const normal = <Alert>Saved</Alert>;
const warning = <Alert variant="warning">Please check your details.</Alert>;
```

```jsx
import { createFactory } from 'go-react';

const Heading = createFactory(
  {
    compact: ({ label }) => <h3>{label}</h3>
  },
  {
    variantProp: 'size',
    defaultVariant: 'compact',
    mapProps: ({ children }) => ({ label: children })
  }
);

const view = <Heading>Settings</Heading>;
```

```jsx
import React from 'react';
import { createFactory } from 'go-react';

const Field = createFactory(
  {
    text: 'input',
    note: React.memo(({ children }) => <small>{children}</small>)
  },
  {
    defaultVariant: 'text',
    unknownVariant: 'throw',
    forwardRef: true
  }
);
const inputRef = React.createRef();
const view = <Field ref={inputRef} aria-label="Search" defaultValue="Ada" />;
// After mounting, inputRef.current is the selected input element.
```

---

<!-- api: {"name":"createDecorator","signature":"createDecorator(decoratorMappings, options?)","group":"Composition","type":"React.ElementType","returns":"The component applies enabled decorators in the configured order.","root":true} -->

### `createDecorator(decoratorMappings, options?)`

Creates a component that applies selected wrappers around its children.

A truthy mapped prop activates a layer. Use a boolean to enable it or an object to supply named props. Other truthy flags contribute no props.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `decoratorMappings` | `object` | — | Captured decorator types. |
| 2 | `options?` | `object` | `{}` | Factory configuration. Omission selects the property defaults below. |

**Configuration properties and wrapper arguments**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `decoratorMappings` | `object` | — | Own prop names mapped to React component types. Mappings are captured when the factory is created. |
| 2 | `options.order?` | `string \| string[]` | `'first-to-last'` | Application order is **innermost to outermost**. `'last-to-first'` reverses it. An array selects/orders enabled entries. Omitted, false, and absent entries are not applied. An unrecognised string logs a warning and uses input order. |
| 3 | `options.mode?` | `'component' \| 'legacy'` | `'component'` | Component mode renders stable React component layers. Legacy mode adapts hook-free `(params, { props }) => ReactNode` callbacks. |

Returned component props: `children` plus the mapped flags/parameter objects.

Without an order array, enabled decorators follow the order of their incoming props. `'last-to-first'` reverses that sequence. To fix the nesting independently of JSX prop order and mapping order, supply an explicit `order` array when creating the decorator. The first listed decorator is innermost. The array still selects only enabled entries and excludes names omitted from it. Reordering props then preserves the same nesting. Enabling or disabling actual layers can still remount descendants.

**Returns**

**a React component type**. Component-mode decorators may use hooks and can be class, memo, or forwardRef components. Aliases sharing one component retain their own parameters. Legacy callbacks and other render callbacks must not call hooks. Toggling the actual wrapper nesting can still legitimately remount descendants. Stable component layers prevent hook-sequence corruption, not all remounts.

**Examples**

```jsx
import { createDecorator } from 'go-react';

const Frame = ({ children, title }) => <section title={title}>{children}</section>;
const Emphasis = ({ children }) => <strong>{children}</strong>;
const Decorator = createDecorator({ frame: Frame, emphasis: Emphasis });

const view = (
  <Decorator frame={{ title: 'Message' }} emphasis>
    Hello
  </Decorator>
);
// <Emphasis><Frame title="Message">Hello</Frame></Emphasis>
```

```jsx
import { createDecorator } from 'go-react';

const Decorator = createDecorator(
  {
    frame: ({ children }, { props }) => <section title={props.label}>{children}</section>
  },
  { mode: 'legacy', order: ['frame'] }
);

const view = (
  <Decorator frame label="Legacy context">
    Hello
  </Decorator>
);
```

#### Fixed decorator order

Specify an order array when wrapper ancestry must remain stable. Both views below render `Emphasis` outside `Frame`, regardless of the order of their props.

```jsx
import { createDecorator } from 'go-react';

const Frame = ({ children }) => <section>{children}</section>;
const Emphasis = ({ children }) => <strong>{children}</strong>;
const Decorator = createDecorator({ emphasis: Emphasis, frame: Frame }, { order: ['frame', 'emphasis'] });

const first = (
  <Decorator frame emphasis>
    Hello
  </Decorator>
);
const reordered = (
  <Decorator emphasis frame>
    Hello
  </Decorator>
);
// Both: <Emphasis><Frame>Hello</Frame></Emphasis>
```

---

<!-- api: {"name":"withPersistence","signature":"withPersistence(Component, config)","group":"Composition","type":"React.ElementType","returns":"The component renders loading, ready or error output for the current resource key.","root":true} -->

### `withPersistence(Component, config)`

Creates a component that loads saved props and injects an asynchronous save callback.

Choose what the user sees while loading, after a successful load and when storage fails.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | — | Wrapped component. |
| 2 | `config` | `object` | — | Required persistence configuration. |

**Configuration properties**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `config.storageKey` | `string \| function` | — | Required nonblank string or pure `(callerProps) => string` resolver. The resolver receives caller props excluding `ref`, before loading. |
| 2 | `config.load?` | `function` | — | `(storageKey) => props \| Promise<props>`. May return `null`/`undefined` when no saved props exist. Missing/failed loaders enter the error state. |
| 3 | `config.save?` | `function` | — | `(storageKey, data) => any \| Promise<any>`. |
| 4 | `config.mapLoadedProps?` | `function \| null \| undefined` | — | Optional synchronous `(data, callerProps, { storageKey }) => object \| null \| undefined`. Maps loaded data into the props that override caller props. Nullish results inject nothing. Without a mapper, the wrapper spreads the loaded props over the caller props. |
| 5 | `config.placeholder?` | `ReactNode` | `null` | Rendered during loading. |
| 6 | `config.errorFallback?` | `ReactNode \| function` | `null` | Static error UI or hook-free `({ error, retry, storageKey }) => ReactNode` callback. |
| 7 | `config.onError?` | `function` | — | `(error, { operation, storageKey }) => void \| Promise<void>`, where operation is `'load'` or `'save'`. |
| 8 | `config.onSaveProp?` | `string` | `'onSave'` | Name of the injected save callback prop. |
| 9 | `config.onUpdateProp?` | `string` | — | Deprecated alias for `onSaveProp`. If both are supplied, they must agree. |
| 10 | `config.forwardRef?` | `boolean` | `false` | Passes a caller ref to the editor when enabled. See [wrapper refs](#wrapper-refs). |

Call `onSave(data)` to save a change. Destructure the callback before spreading props onto a host element. This leaves `onUpdate` available for the lifecycle events of `Container` and `EventComponent`. Keep callbacks out of persisted data. Use `mapLoadedProps` to select just the data your editor needs.

Choose a stable, unique key for each record. The exact string controls loading, saving and remounting, including any surrounding whitespace. The library never derives keys from component names.

Wrapped `logger` prop **object**, default `console`. Used for warnings/error reports and still forwarded to the wrapped component. Later committed logger props affect subsequent reports, not load identity.

**Returns**

**a React component type**. Loaded props override caller props using ordinary object spread, including explicit `undefined`. The injected save callback wins over either source. This differs intentionally from the defined-value merges used by the composition helpers.

**Errors**

A missing, non-string or blank fixed key throws `TypeError` when you create the wrapper. A resolver that returns a non-string or blank key throws `TypeError` during rendering, before storage access. Save prop names must be nonblank strings other than React's reserved `key` and `ref`. Conflicting aliases, invalid callback names and non-boolean `forwardRef` settings throw `TypeError` at wrapper creation.

Storage failures enter the documented load/save reporting path. Key resolver, mapper and render callback errors remain ordinary React errors.

**Examples**

```jsx
import { withPersistence } from 'go-react';

function NotesEditor({ text = '', onSave }) {
  return (
    <textarea
      defaultValue={text}
      onBlur={async (event) => {
        const saved = await onSave({ text: event.currentTarget.value });
        if (!saved) console.warn('The note was not saved.');
      }}
    />
  );
}

const SavedNotes = withPersistence(NotesEditor, {
  storageKey: 'notes',
  load: (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
  save: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
  placeholder: <p>Loading notes…</p>,
  errorFallback: ({ retry }) => <button onClick={retry}>Could not load. Retry</button>,
  onError: (error, details) => console.error(details.operation, error)
});

const view = <SavedNotes />;
```

The save callback resolves **`true`** after a successful save and **`false`** for a missing handler, `null`/`undefined` data, or a failed save. Missing handlers/data are warned about. Thrown/rejected storage errors also reach `onError`. Falsy non-null payloads (`false`, `0`, `''`) are valid. Save failures do not replace the ready editor with loading/error UI.

`retry()` starts another load for the same currently owned resource key. Cleanup ignores obsolete Strict Mode, retry, and unmount completions. It does not abort underlying I/O. Saves are not serialised or debounced, and successful saves do not automatically replace the loaded props. With a key resolver, changing the resolved key replaces the inner resource owner: the loading placeholder appears immediately, previous editor state unmounts, and a fresh load begins. Unrelated prop changes that resolve to the same key preserve editor state and the save callback identity. A key change does not cache old resources. Returning to a previous key starts a fresh load. Previously retained save callbacks still save to their original key. Retry callbacks from unmounted resource owners cannot reload the current resource. Exceptions thrown by render callbacks remain normal React errors, not storage errors.

A mapper can keep persisted data under a dedicated prop instead of overwriting identity/configuration fields. It runs against current caller props after loading, not as storage I/O. Mapper/key-resolver errors are normal React render errors and do not call `onError` as load/save failures. Display names use `Persisted(ComponentName)`.

```jsx
import { withPersistence } from 'go-react';

const documents = new Map([['document:1', { text: 'Saved document' }]]);
function Editor({ initialData, onSave }) {
  return (
    <textarea
      aria-label="Document"
      defaultValue={initialData?.text ?? ''}
      onBlur={(event) => onSave({ text: event.currentTarget.value })}
    />
  );
}
const PersistedEditor = withPersistence(Editor, {
  storageKey: ({ documentId }) => `document:${documentId}`,
  load: (key) => documents.get(key),
  save: (key, data) => documents.set(key, data),
  mapLoadedProps: (data) => ({ initialData: data }),
  placeholder: <p>Loading document…</p>
});
const view = <PersistedEditor documentId="1" />;
// Reuse PersistedEditor with another documentId. Do not create it inside render.
```

---

<!-- api: {"name":"composeRefs","signature":"composeRefs(...refs)","group":"Refs and events","type":"Function","returns":"Attaching sets each destination. Detaching releases every attachment in order.","call":"(node) => (() => void) | undefined","root":true} -->

### `composeRefs(...refs)`

Creates a callback that shares attachment and cleanup across ref destinations.

A single composed ref can update both object refs and callback refs.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `...refs` | `function \| { current: any } \| null \| undefined` | Ref destinations in call order. Nullish slots are ignored. Callback refs may return a synchronous cleanup function. Legacy string refs and objects without a `current` field are invalid configuration and throw before attachment. |

**Returns**

**`Function`**. Every call to `composeRefs` creates a new function. Use `useComposedRefs` inside a component to preserve its identity across renders. It does not render or clone elements. Each supplied ref slot is processed separately, even if two slots contain the same ref.

**Errors**

Invalid ref destinations throw `TypeError` before attachment. Attachment and cleanup failures follow the rollback and first-error rules below.

**Examples**

```javascript
import React from 'react';
import { composeRefs } from 'go-react';

const objectRef = React.createRef();
const seen = [];
const ref = composeRefs(objectRef, node => { seen.push(node); }, null);
const handle = { focus() {} };
ref(handle);
const attached = objectRef.current === handle;   // => true
ref(null);
// objectRef.current === null. Seen contains [handle, null].
```

Attaching a replacement first releases the previous attachment. Callback cleanup functions replace that callback's null-detach call. Callbacks without cleanups receive `null`, and object refs are cleared. All registered cleanups are attempted in input order. The first thrown value is rethrown afterward. Attachment failures roll back successful prior attachments, preserving the original failure. A callback that throws during attachment must clean up any partial side effects it created itself. Ref callbacks/cleanups are synchronous. Returned promises are not awaited or handled.

React 18 receives a void callback return and uses its null-detach path. React 19 receives an idempotent cleanup function (selected from the installed React version). Calling an old cleanup after a replacement through the same composed ref cannot clear the newer attachment. Each call publishes a new ownership generation before releasing the previous one. If an attachment or cleanup synchronously calls the same composed ref again, the newer call wins. The older call stops attaching untouched slots. A disposer returned after its attachment was superseded is released immediately. Stale null notifications and object-ref clears cannot overwrite the newer generation, even when it reuses the same node. A supplied disposer still owns its own side effects and must not clear resources acquired by another call. Detached cleanup can throw to the caller/React. It is not silently swallowed.

---

<!-- api: {"name":"useComposedRefs","signature":"useComposedRefs(...refs)","group":"Refs and events","type":"Function","returns":"React attaches and detaches the destinations through the memoised callback.","call":"(node) => (() => void) | undefined","root":true} -->

### `useComposedRefs(...refs)`

Returns a composed callback ref memoised by destination identity.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `...refs?` | `function \| { current: any } \| null \| undefined` | The same inputs as `composeRefs`. Keep the number and order of slots fixed across renders. Use `null` for an optional ref. Changing the number of slots throws rather than returning a stale ref callback. |

**Returns**

**`Function`** — `(node) => (() => void) | undefined`. A composed callback ref memoised by destination identity. Replacing a destination creates a new callback so React detaches the old refs and attaches the new ones. React controls memo-cache lifetime. This is not a persistent global cache. It is a hook and must run inside a client component/custom hook, unconditionally. It inherits all cleanup/error rules of `composeRefs`.

**Errors**

Invalid destinations or a changed slot count throw `TypeError`. Attachment and cleanup failures use the `composeRefs` contract.

**Examples**

Pass `null` for an optional destination to keep the same number of ref slots. Rerendering from `view` to `unobserved` clears `observerRef.current` while `inputRef.current` still points to the same input.

```jsx
import React from 'react';
import { useComposedRefs } from 'go-react';

function Field({ inputRef, observerRef = null }) {
  const ref = useComposedRefs(inputRef, observerRef);
  return <input ref={ref} aria-label="Search" />;
}

const inputRef = React.createRef();
const observerRef = React.createRef();
const view = <Field inputRef={inputRef} observerRef={observerRef} />;
const unobserved = <Field inputRef={inputRef} />;
```

See [Share a ref between owners](../README.md#share-a-ref-between-owners) for a search field that focuses the input from inside the component.

---

<!-- api: {"name":"composeEventHandlers","signature":"composeEventHandlers(consumerHandler?, internalHandler?, options?)","group":"Refs and events","type":"Function","returns":"The consumer runs first. Cancellation can skip the internal handler.","call":"(...args) => void","root":true} -->

### `composeEventHandlers(consumerHandler?, internalHandler?, options?)`

Creates a handler that runs consumer behaviour before internal behaviour.

By default, the consumer can cancel the internal handler by calling `event.preventDefault()`.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `consumerHandler?` | `function \| null \| undefined` | — | Runs first with the same receiver and arguments supplied to the returned function. |
| 2 | `internalHandler?` | `function \| null \| undefined` | — | Runs second unless cancellation blocks it. |
| 3 | `options.checkDefaultPrevented?` | `boolean` | `true` | With the default policy, the first argument is an event with a `defaultPrevented` property. Internal behaviour is skipped when it is truthy after the consumer handler. Set to `false` to run regardless of that flag. Non-function handlers and non-boolean policy values throw during composition. |

**Returns**

**a synchronous handler returning `undefined`**. Missing handlers are allowed. All extra arguments and `this` are preserved. A consumer exception stops execution and propagates. An internal exception also propagates. `return false` is not cancellation. Promises are not awaited or caught: an async consumer must call `preventDefault()` before awaiting to block the immediate internal handler. Handle async errors inside the supplied handler. This helper does not call `preventDefault()` or `stopPropagation()` itself and is not a general async pipeline.

**Errors**

Invalid handlers or a non-boolean policy throw `TypeError`. Handler errors propagate. Returned promises are not consumed.

**Examples**

```javascript
import { composeEventHandlers } from 'go-react';

const calls = [];
const event = {
  defaultPrevented: false,
  preventDefault() {
    this.defaultPrevented = true;
  }
};
const handleClick = composeEventHandlers(
  (event) => {
    calls.push('consumer');
    event.preventDefault();
  },
  () => {
    calls.push('open menu');
  }
);
handleClick(event);
// calls => ['consumer']. Opening was canceled.
```

---

<!-- api: {"name":"findElement","signature":"findElement(elements, predicate, options?)","group":"Element searches","type":"ElementLike | undefined","returns":"The original matching node is returned, or undefined when there is no match.","root":true} -->

### `findElement(elements, predicate, options?)`

Returns the first supplied element-like node accepted by a synchronous predicate.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `elements` | `any` | — | One element or finite acyclic nested arrays/iterables. Structural `{ props: object, type?, key? }` nodes are accepted consistently with the existing searches. |
| 2 | `predicate` | `function` | — | Synchronous `(element, encounterIndex) => truthy match`. Indices count only visited element-like nodes, in depth-first encounter order, not original array positions. Invalid predicates throw even for empty input. |
| 3 | `options.deep?` | `boolean` | `false` | Only exactly `true` enters supplied `props.children`. Arrays and iterables are transparent regardless of this flag. |

**Returns**

**`ElementLike | undefined`**. The original matching element-like node or `undefined`. Stops at the first match. Primitive children are not passed to the predicate. Raw keys and identities are unchanged. Does not execute components or enter portals. Unfinished iterators are closed on early return/failure using the same error-precedence rules as the existing structural searches. Predicates must not be async: returned promises, like any other object, are truthy rather than awaited. Callback errors propagate.

**Errors**

Invalid predicates and malformed iterators throw `TypeError`. Predicate and iterator errors propagate with the cleanup precedence described below.

**Examples**

```jsx
import { findElement } from 'go-react';

function Command({ children }) { return <button>{children}</button>; }
const disabled = <Command key="a" disabled>Unavailable</Command>;
const enabled = <Command key="b">Save</Command>;
const firstEnabled = findElement([disabled, [enabled]], element =>
  element.type === Command && element.props.disabled !== true);
firstEnabled === enabled;      // => true
```

For presence-only deep queries use a predicate such as `Object.prototype.hasOwnProperty.call(element.props, 'title')` with `{ deep: true }`. No ambiguous positional `undefined` value is required.

---

<!-- api: {"name":"findElements","signature":"findElements(elements, predicate, options?)","group":"Element searches","type":"ElementLike[]","returns":"Original matching nodes are collected in encounter order, including duplicate occurrences.","root":true} -->

### `findElements(elements, predicate, options?)`

Returns every supplied element-like node accepted by a synchronous predicate.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `elements` | `any` | — | Same finite structural input contract as `findElement`. |
| 2 | `predicate` | `function` | — | Synchronous `(element, encounterIndex) => truthy match`. Invalid predicates throw immediately. |
| 3 | `options.deep?` | `boolean` | `false` | Exactly `true` enters supplied `props.children`. Arrays/iterables are always transparent. |

**Returns**

**`ElementLike[]`**. An array of original matching nodes, in depth-first encounter order. Duplicate occurrences are retained, no keys are rewritten, and no components are rendered. Empty input returns `[]`. Predicate, deep-traversal, async-callback limitations and exceptional iterator-cleanup rules are identical to `findElement`.

**Errors**

Invalid predicates and malformed iterators throw `TypeError`. Predicate and iterator errors follow the same cleanup precedence as `findElement`.

**Examples**

```jsx
import { findElements } from 'go-react';

const button = <button key="save">Save</button>;
const link = (
  <a key="help" href="/help">
    Help
  </a>
);
const label = <span key="label">Actions</span>;
const actions = findElements([label, [button, link]], (element) => element.type === 'button' || element.type === 'a');
// actions => [button, link], preserving both element identities.
```

---

<!-- api: {"name":"findElementByProp","signature":"findElementByProp(elements, propName, propValue?, options?)","group":"Element searches","type":"ElementLike | undefined","returns":"The original matching node is returned, or undefined when there is no match.","root":true} -->

### `findElementByProp(elements, propName, propValue?, options?)`

Returns the first element matching a strict prop value or own-property presence.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `elements` | `any` | — | One element, or a finite acyclic collection of nested arrays/iterables. |
| 2 | `propName` | `string` | — | Property name, including special `'key'` and `'ref'`. |
| 3 | `propValue?` | `any` | — | , optional. When supplied, matches with `===`. When omitted entirely, matches own-property presence. Explicit `undefined` is a value test. |
| 4 | `options.deep?` | `boolean` | `false` | If exactly `true`, also traverses each element's `props.children` depth-first. |

**Returns**

**`ElementLike | undefined`**. The original match, or `undefined` when no node matches. Arrays/iterables are transparent even without deep mode. Keys are not rewritten. React converts numeric keys to strings. Primitive child values never match. Search does not execute components or enter portal contents. Unfinished iterators are closed when first-match traversal exits early. A missing ordinary prop and an explicitly `undefined` prop both match an explicit `undefined` value. `NaN` does not match itself under `===`.

**Errors**

Malformed iterators throw `TypeError`. Iterator and matching errors propagate with the cleanup precedence below.

**Examples**

```jsx
import { findElementByProp } from 'go-react';

const first = <span key="first" id="a" />;
const second = <span key="second" title={undefined} />;

findElementByProp([first, second], 'id', 'a') === first;                 // => true
findElementByProp([first, second], 'title') === second;                  // => true (own property)
findElementByProp([first, second], 'title', undefined) === first;        // => true (value)
findElementByProp([first, second], 'key', 'second') === second;          // => true

const nested = <section>{[[second]]}</section>;
findElementByProp(nested, 'key', 'second', { deep: true }) === second;   // => true
```

Callable iterables are transparent containers too. Traversal invokes their iterator method, never the function itself. Ordinary component functions are not rendered or matched as structural nodes.

All five searches capture each iterable's iterator factory once and each acquired iterator's `next` method once, calling them with their original receiver. Later mutation of `iterator.next` does not replace the captured method. Iterator factories and `next()` calls must return objects (callable objects are permitted). Malformed primitive results throw `TypeError` before `done` or `value` is read. Acquired iterators also participate in cleanup when reading `next` fails. These checks do not detect or terminate a genuinely infinite or cyclic structure. Inputs must still be finite and acyclic.

All five structural search helpers (`findElement`, `findElements`, `findElementByProp`, `findElementsByProps`, and `findElementsByType`) attempt to close every unfinished iterator, innermost first, even when an iterator's `return()` method or getter throws. If traversal or matching already failed, that original thrown value remains the error. Otherwise, the first cleanup failure is rethrown after the remaining close attempts. Later cleanup failures do not replace the first one. Caller-owned errors are not mutated. An exhausted iterator is not closed again.

---

<!-- api: {"name":"findElementsByProps","signature":"findElementsByProps(elements, props, options?)","group":"Element searches","type":"ElementLike[]","returns":"Original matches are collected in encounter order. No match produces an empty array.","root":true} -->

### `findElementsByProps(elements, props, options?)`

Returns every element whose requested props match using deep equality.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `elements` | `any` | — | One element or finite acyclic nested arrays/iterables. |
| 2 | `props` | `object` | — | Required prop values. `null`/`undefined` returns no matches. An empty object matches every element-like node. |
| 3 | `options.deep?` | `boolean` | `false` | Traverses `props.children` when exactly `true`. |

**Returns**

**`ElementLike[]`**. An array of matching elements, in depth-first encounter order. Special `key`/`ref` values are read safely. Arrays/iterables are transparent, duplicate occurrences are preserved, and components/portals are not rendered or entered. Prop matching uses the default `isEqual` comparison from `go-equality` {{EQUALITY_VERSION}}. In this version, dates compare timestamps, maps and sets compare their contents without requiring the same insertion order, and regular expressions compare their patterns, flags and own properties including `lastIndex`. ArrayBuffer and DataView values compare the relevant bytes. Typed arrays compare their element kind and numeric values. Distinct opaque values such as WeakMap and WeakSet are identity-only. Nested supported values follow those rules too. See the dependency's [equality contract](https://github.com/fishgoldworks/go-equality/blob/master/docs/API.md#isequalvalue-other) for complete type, wrapper and callback semantics. This differs from the strict `===` comparison used by `findElementByProp`.

**Errors**

Malformed iterators throw `TypeError`. Iterator and equality errors propagate with structural-search cleanup precedence.

**Examples**

```jsx
import { findElementsByProps } from 'go-react';

const first = <span key="a" data={{ active: true }} />;
const second = <span key="b" data={{ active: false }} />;

findElementsByProps([first, second], { data: { active: true } });                // => [first]
findElementsByProps([first, second], { key: 'b' });                              // => [second]
findElementsByProps([first, second], {});                                        // => [first, second]
findElementsByProps(<section>{first}</section>, { key: 'a' }, { deep: true });   // => [first]
```

---

<!-- api: {"name":"findElementsByType","signature":"findElementsByType(elements, type, options?)","group":"Element searches","type":"ElementLike[]","returns":"Original matches are collected in encounter order. Rendered component output is not inspected.","root":true} -->

### `findElementsByType(elements, type, options?)`

Returns every element with the exact supplied host or component type.

**Parameters**

| ID | Parameter | Type | Default | Description |
| --- | --- | --- | --- | --- |
| 1 | `elements` | `any` | — | One element or finite acyclic nested arrays/iterables. |
| 2 | `type` | `React.ElementType` | — | Exact type reference or host tag string. `null`/`undefined` yields no matches. |
| 3 | `options.deep?` | `boolean` | `false` | Traverses descendant `props.children` when exactly `true`. |

**Returns**

**`ElementLike[]`**. An array of matching elements in encounter order. A memo-wrapped type is distinct from its unwrapped function. The helper inspects supplied elements, not the output a component would render.

**Errors**

Malformed iterators throw `TypeError`. Iterator errors propagate with structural-search cleanup precedence.

**Examples**

```jsx
import { findElementsByType } from 'go-react';

function Item({ children }) { return <li>{children}</li>; }
const item = <Item key="item">One</Item>;
const host = <li key="host">Two</li>;
const children = [item, host];

findElementsByType(children, Item);                              // => [item]
findElementsByType(children, 'li');                              // => [host], not [item, host]
findElementsByType(<ul>{children}</ul>, Item, { deep: true });   // => [item]
```

---

<!-- api: {"name":"asArray","signature":"asArray(value)","group":"Element and prop utilities","type":"Array","returns":"Nullish values produce an empty array. A scalar is wrapped. Arrays retain identity.","root":true} -->

### `asArray(value)`

Converts a nullish value or scalar to an array while preserving existing arrays.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `value` | `any` | The value to convert. |

**Returns**

**Array**. Arrays retain their identity, holes, and nesting. Each nullish input call creates an empty array. This is not React's `Children.toArray`.

**Examples**

```javascript
import { asArray } from 'go-react';

asArray(null);                 // => []
asArray(undefined);            // => []
asArray('hello');              // => ['hello']
asArray(false);                // => [false]
asArray(0);                    // => [0]

const items = [1, 2];
asArray(items) === items;      // => true

const values = new Set([1, 2]);
asArray(values);               // => [values], not [1, 2]
```

---

<!-- api: {"name":"getElementPropValue","signature":"getElementPropValue(element, propName)","group":"Element and prop utilities","type":"any | undefined","returns":"The prop value is returned. Invalid elements and missing fields produce undefined.","root":true} -->

### `getElementPropValue(element, propName)`

Returns one prop from a valid React element, including warning-safe key and ref access.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `element` | `ReactElement` | The element to inspect. Other values return `undefined`. |
| 2 | `propName` | `string` | Property name, including `'key'` or `'ref'`. |

**Returns**

**`any | undefined`**. The selected value, or `undefined` for a missing prop or invalid element. Unlike the search helpers' structural compatibility, this accessor requires `React.isValidElement(element)`. Ref access supports the React 18/19 element representations without invoking React's warning accessors.

**Examples**

```jsx
import React from 'react';
import { getElementPropValue } from 'go-react';

const ref = React.createRef();
const element = <input key="name" id="name" ref={ref} />;

getElementPropValue(element, 'id');                    // => 'name'
getElementPropValue(element, 'key');                   // => 'name'
getElementPropValue(element, 'ref') === ref;           // => true
getElementPropValue(element, 'missing');               // => undefined
getElementPropValue({ props: { id: 'name' } }, 'id');  // => undefined (not a React element)
```

---

<!-- api: {"name":"getElementPropValues","signature":"getElementPropValues(elements, propName)","group":"Element and prop utilities","type":"Array","returns":"Invalid entries are skipped. Missing and null prop values on valid elements remain.","root":true} -->

### `getElementPropValues(elements, propName)`

Returns prop values from valid React elements in one-level input.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `elements` | `ReactElement \| Array \| null \| undefined` | One element or an array of child values. |
| 2 | `propName` | `string` | Property to collect, including `'key'` and `'ref'`. |

**Returns**

**`Array`**. The collected prop values. Invalid entries are skipped. Missing/null prop values on valid elements are retained. This helper deliberately does not flatten arrays or traverse descendants.

**Examples**

```jsx
import { getElementPropValues } from 'go-react';

const first = <span key="a" title="First" />;
const second = <span key="b" />;

getElementPropValues([first, second], 'title');          // => ['First', undefined]
getElementPropValues([first, second], 'key');            // => ['a', 'b']
getElementPropValues([false, first, [second]], 'key');   // => ['a'] (shallow)
getElementPropValues(null, 'id');                        // => []
```

---

<!-- api: {"name":"isValidDomProp","signature":"isValidDomProp(prop, type?)","group":"Element and prop utilities","type":"boolean","returns":"true means the name is allowed. Values, event support and safety are not validated.","root":true} -->

### `isValidDomProp(prop, type?)`

Determines whether a prop name belongs to the maintained DOM-prop allowlist.

The allowlist covers common React DOM props. Validate the values separately.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `prop?` | `string` | Prop name. Non-string names return `false`. |
| 2 | `type?` | `string` | , optional. Case-insensitive host tag name used for element-specific props. |

**Returns**

**boolean**. Generic props, `data-*`, `aria-*`, and names matching `on` followed by a capital letter are accepted. That event-name rule also accepts non-native names. It does not prove React supports a particular event. Without a string tag only generic/data/aria/event names are considered. Common input/media/SVG props are included. `inputMode` and `enterKeyHint` are global. `form` is supported on form-associated controls; submit overrides are supported on buttons and inputs; `open` is supported on details and dialog elements. Unsupported/custom attributes may require explicit forwarding. Values, URLs, HTML, and custom-element schemas are not validated.

**Examples**

```javascript
import { isValidDomProp } from 'go-react';

isValidDomProp('id', 'div');                       // => true
isValidDomProp('data-testid', 'div');              // => true
isValidDomProp('aria-label', 'button');            // => true
isValidDomProp('onClick', 'button');               // => true
isValidDomProp('defaultChecked', 'input');         // => true
isValidDomProp('form', 'button');                  // => true
isValidDomProp('formAction', 'input');             // => true
isValidDomProp('inputMode', 'textarea');           // => true
isValidDomProp('open', 'details');                 // => true
isValidDomProp('formAction', 'div');               // => false
isValidDomProp('controls', 'video');               // => true
isValidDomProp('viewBox', 'svg');                  // => true
isValidDomProp('children', 'div');                 // => false
isValidDomProp('dangerouslySetInnerHTML', 'div');  // => false
isValidDomProp('applicationState', 'div');         // => false
```

---

<!-- api: {"name":"pickValidDomProps","signature":"pickValidDomProps(props, tag)","group":"Element and prop utilities","type":"object | null | undefined","returns":"Non-null inputs produce a new filtered object. Nullish inputs pass through unchanged.","root":true} -->

### `pickValidDomProps(props, tag)`

Returns own enumerable string props allowed for a host tag.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `props` | `object \| null \| undefined` | Input props. Nullish inputs are returned unchanged. |
| 2 | `tag` | `string` | Host tag. Non-string tags return an empty object for non-null input. |

**Returns**

**`object | null | undefined`**. A new object, or the original nullish value. Input props are not mutated. Inherited/non-enumerable fields are not copied. The allowlist's limitations remain applicable.

**Examples**

```javascript
import { pickValidDomProps } from 'go-react';

pickValidDomProps({ id: 'name', defaultChecked: true, internalState: 1 }, 'input');
// => { id: 'name', defaultChecked: true }

pickValidDomProps({ id: 'name' }, null);   // => {}
pickValidDomProps(null, 'div');            // => null
```

---

<!-- api: {"name":"pickElementProps","signature":"pickElementProps(props, type)","group":"Element and prop utilities","type":"object | null | undefined","returns":"Host props are filtered, fragments receive an empty object and custom targets retain the input.","root":true} -->

### `pickElementProps(props, type)`

Returns props using the forwarding policy for the render target.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `props` | `object \| null \| undefined` | Input props. |
| 2 | `type` | `string \| React.ElementType` | Render target. |

**Returns**

**`object | null | undefined`**. The props selected for the target. Nullish inputs pass through. Host tags use `pickValidDomProps`. Fragments receive an empty object. Other targets receive the original props object by identity. It does not validate whether an arbitrary non-host type is renderable.

**Examples**

```javascript
import React from 'react';
import { pickElementProps } from 'go-react';

const props = { id: 'card', internalState: 42 };
function Card() { return null; }

pickElementProps(props, 'div');            // => { id: 'card' }
pickElementProps(props, React.Fragment);   // => {}
pickElementProps(props, Card) === props;   // => true
pickElementProps(undefined, 'div');        // => undefined
```

---

<!-- api: {"name":"COMPONENT_EVENT_TYPES","signature":"COMPONENT_EVENT_TYPES","group":"Constants","type":"","returns":"","root":true} -->

### `COMPONENT_EVENT_TYPES`

Names the frozen mount, update and unmount events.

Import this constant from the package root.

**Value**

**`{ MOUNT: 'mount', UNMOUNT: 'unmount', UPDATE: 'update' }`**. The object is frozen. Use its fields without modifying it.

**Examples**

```javascript
import { COMPONENT_EVENT_TYPES, EventComponent } from 'go-react';

COMPONENT_EVENT_TYPES.MOUNT;     // => 'mount'
COMPONENT_EVENT_TYPES.UPDATE;    // => 'update'
COMPONENT_EVENT_TYPES.UNMOUNT;   // => 'unmount'

const component = new EventComponent({});
component.on(COMPONENT_EVENT_TYPES.UPDATE, (event) => console.log(event.detail.prevProps));
```

---

<!-- api: {"name":"ERROR_BOUNDARY_EVENT_TYPES","signature":"ERROR_BOUNDARY_EVENT_TYPES","group":"Constants","type":"","returns":"","root":true} -->

### `ERROR_BOUNDARY_EVENT_TYPES`

Names the frozen lifecycle events and the catch event.

Import this constant from the package root.

**Value**

**`{ MOUNT: 'mount', UNMOUNT: 'unmount', UPDATE: 'update', CATCH: 'catch' }`**. Event methods and lifecycle callbacks use the same names.

**Examples**

```javascript
import { ERROR_BOUNDARY_EVENT_TYPES, ErrorBoundary } from 'go-react';

ERROR_BOUNDARY_EVENT_TYPES.CATCH;  // => 'catch'
ERROR_BOUNDARY_EVENT_TYPES.MOUNT;  // => 'mount'

const boundary = new ErrorBoundary({ children: null });
boundary.on(ERROR_BOUNDARY_EVENT_TYPES.CATCH, (event) => console.log(event.detail.error));
```

---

<!-- api: {"name":"EventComponent.on","signature":"EventComponent.on(eventType, handler)","group":"Instance methods","type":"EventComponent","returns":"The same instance is returned for chaining."} -->

### `EventComponent.on(eventType, handler)`

Registers an event listener on this component instance.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `eventType` | `string` | Event name. |
| 2 | `handler` | `Function` | Listener called with (event, context). Off requires the original handler. |

**Returns**

**`EventComponent`**. The same instance is returned for chaining.

**Examples**

```javascript
import { EventComponent } from 'go-react';

const component = new EventComponent({});
const handler = () => {};
component.on('change', handler) === component;   // => true
```

**Notes**

Inherited by Container, DynamicComponent and ErrorBoundary. Listener exceptions propagate. The emitter reserves the name `error`. Register its listener before emitting that event.

---

<!-- api: {"name":"EventComponent.off","signature":"EventComponent.off(eventType, handler)","group":"Instance methods","type":"EventComponent","returns":"The same instance is returned for chaining."} -->

### `EventComponent.off(eventType, handler)`

Removes the listener with the same event type and handler identity.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `eventType` | `string` | Event name. |
| 2 | `handler` | `Function` | Listener called with (event, context). Off requires the original handler. |

**Returns**

**`EventComponent`**. The same instance is returned for chaining.

**Examples**

```javascript
import { EventComponent } from 'go-react';

const component = new EventComponent({});
const handler = () => {};
component.off('change', handler) === component;  // => true
```

**Notes**

Inherited by Container, DynamicComponent and ErrorBoundary. Listener exceptions propagate. The emitter reserves the name `error`. Register its listener before emitting that event.

---

<!-- api: {"name":"EventComponent.once","signature":"EventComponent.once(eventType, handler)","group":"Instance methods","type":"EventComponent","returns":"The same instance is returned for chaining."} -->

### `EventComponent.once(eventType, handler)`

Registers a listener for at most one event notification.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `eventType` | `string` | Event name. |
| 2 | `handler` | `Function` | Listener called with (event, context). Off requires the original handler. |

**Returns**

**`EventComponent`**. The same instance is returned for chaining.

**Examples**

```javascript
import { EventComponent } from 'go-react';

const component = new EventComponent({});
const handler = () => {};
component.once('change', handler) === component;   // => true
```

**Notes**

Inherited by Container, DynamicComponent and ErrorBoundary. Listener exceptions propagate. The emitter reserves the name `error`. Register its listener before emitting that event.

---

<!-- api: {"name":"EventComponent.notifyEvent","signature":"EventComponent.notifyEvent(event, eventOptions?, callback?)","group":"Instance methods","type":"Event","returns":"The created or supplied event object is returned."} -->

### `EventComponent.notifyEvent(event, eventOptions?, callback?)`

Notifies listeners, then an optional callback, using one event and resolved context.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `event` | `string \| Event` | Event name or existing Event, including an Event from another realm. |
| 2 | `eventOptions?` | `object` | CustomEvent constructor options. Ignored for existing events. |
| 3 | `callback?` | `Function` | Runs after listeners with (event, context). |

**Returns**

**`Event`**. The created or supplied event object is returned.

**Examples**

```javascript
import { EventComponent } from 'go-react';

const component = new EventComponent({});
const event = component.notifyEvent('change', { detail: { value: 'Hello' } });
component.notifyEvent(event) === event;  // => true
```

**Notes**

String events require `CustomEvent`. This uses an emitter rather than DOM dispatch. `bubbles` does not produce DOM bubbling. Listener and callback exceptions propagate.

---

<!-- api: {"name":"EventComponent.getEventContext","signature":"EventComponent.getEventContext()","group":"Instance methods","type":"any","returns":"A supplied eventContext wins unless it is undefined. Otherwise this.context is returned."} -->

### `EventComponent.getEventContext()`

Returns the explicit event context or the current React context.

**Parameters**

No parameters.

**Returns**

**`any`**. A supplied eventContext wins unless it is undefined. Otherwise this.context is returned.

**Examples**

```javascript
import { EventComponent } from 'go-react';

const context = { editor: 'notes' };
const component = new EventComponent({ eventContext: context });
component.getEventContext() === context;   // => true
```

---

<!-- api: {"name":"Container.getChildAt","signature":"Container.getChildAt(index)","group":"Instance methods","type":"ReactNode | undefined","returns":"The indexed one-level value, or undefined when absent."} -->

### `Container.getChildAt(index)`

Returns a child by its one-level input position.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `index` | `number` | Position or exact comparison value. |

**Returns**

**`ReactNode | undefined`**. The indexed one-level value, or undefined when absent.

**Examples**

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });
container.getChildAt(0) === child;   // => true
```

**Notes**

No flattening or key rewriting occurs.

---

<!-- api: {"name":"Container.getChildByKey","signature":"Container.getChildByKey(key)","group":"Instance methods","type":"ElementLike | undefined","returns":"The original first matching node, or undefined."} -->

### `Container.getChildByKey(key)`

Returns the first child with a strictly equal original key.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `key` | `any` | Position or exact comparison value. |

**Returns**

**`ElementLike | undefined`**. The original first matching node, or undefined.

**Examples**

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });
container.getChildByKey('name') === child;   // => true
```

**Notes**

Arrays and iterables are transparent, but supplied descendants are not entered. The structural search input and iterator-cleanup contract applies.

---

<!-- api: {"name":"Container.getChildById","signature":"Container.getChildById(id)","group":"Instance methods","type":"ElementLike | undefined","returns":"The original first matching node, or undefined."} -->

### `Container.getChildById(id)`

Returns the first child with a strictly equal id prop.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `id` | `any` | Position or exact comparison value. |

**Returns**

**`ElementLike | undefined`**. The original first matching node, or undefined.

**Examples**

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });
container.getChildById('name') === child;  // => true
```

**Notes**

Arrays and iterables are transparent, but supplied descendants are not entered. The structural search input and iterator-cleanup contract applies.

---

<!-- api: {"name":"Container.getChildrenByType","signature":"Container.getChildrenByType(type)","group":"Instance methods","type":"ElementLike[]","returns":"Original matching nodes in encounter order. No matches yield an empty array."} -->

### `Container.getChildrenByType(type)`

Returns children with the exact host or component type.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `type` | `React.ElementType` | Position or exact comparison value. |

**Returns**

**`ElementLike[]`**. Original matching nodes in encounter order. No matches yield an empty array.

**Examples**

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });
container.getChildrenByType('input')[0] === child;   // => true
```

**Notes**

Arrays and iterables are transparent, but supplied descendants are not entered. The structural search input and iterator-cleanup contract applies.

---

<!-- api: {"name":"Container.getChildren","signature":"Container.getChildren()","group":"Instance methods","type":"Array","returns":"The asArray(children) result. An input array retains identity."} -->

### `Container.getChildren()`

Returns supplied children as a one-level array.

**Parameters**

No parameters.

**Returns**

**`Array`**. The asArray(children) result. An input array retains identity.

**Examples**

```javascript
import React from 'react';
import { Container } from 'go-react';

const child = React.createElement('input', { key: 'name', id: 'name' });
const container = new Container({ children: child });
container.getChildren()[0] === child;  // => true
```

**Notes**

No flattening or key rewriting occurs.

---

<!-- api: {"name":"ErrorBoundary.reset","signature":"ErrorBoundary.reset()","group":"Instance methods","type":"undefined","returns":"A healthy boundary is unchanged. An errored boundary schedules a retry."} -->

### `ErrorBoundary.reset()`

Clears an already-caught error so React can retry the children.

**Parameters**

No parameters.

**Returns**

**`undefined`**. A healthy boundary is unchanged. An errored boundary schedules a retry.

**Examples**

```javascript
import React from 'react';
import { ErrorBoundary } from 'go-react';

const boundaryRef = React.createRef();
const view = React.createElement(ErrorBoundary, { ref: boundaryRef }, 'Ready');
// Clear the cause of the error before calling reset.
// boundaryRef.current.reset();
```

**Notes**

Calls `onReset({ reason: 'imperative', error })` before clearing the error. A throwing observer prevents the clear. If the underlying failure remains, React catches it again.

---

<!-- api: {"name":"provide.overrides","signature":"provide.overrides","group":"Provider overrides","type":"","returns":""} -->

### `provide.overrides`

Stores component-specific prop overrides for one provide factory.

**Value**

A mutable `WeakMap` keyed by original component identities. The property is enumerable, non-writable and non-configurable. Each factory owns its map. All wrappers from that factory share it.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label() {
  return null;
}
provide.overrides.set(Label, { label: 'Preview' });
```

**Notes**

Entries may be props objects or synchronous `(context) => props` factories. Falsy entries or results are ignored. Overrides run after mapping and before the caller merge. Mutations do not trigger renders. Do not share this map as request-local state.

---

<!-- api: {"name":"provide.overrides.set","signature":"provide.overrides.set(Component, override)","group":"Provider overrides","type":"WeakMap","returns":"The same overrides map is returned."} -->

### `provide.overrides.set(Component, override)`

Sets an override for the original component identity.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original object/function component identity. |
| 2 | `override` | `any` | Props object or synchronous factory. Falsy values mean no override. |

**Returns**

**`WeakMap`**. The same overrides map is returned.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label() {
  return null;
}
provide.overrides.set(Label, { label: 'Preview' });
provide.overrides.set(Label, { label: 'Updated' });
```

**Notes**

These are native WeakMap operations. set rejects primitive keys with TypeError. Get/has/delete do not match primitive keys. Map changes are observed on a later render.

---

<!-- api: {"name":"provide.overrides.get","signature":"provide.overrides.get(Component)","group":"Provider overrides","type":"any | undefined","returns":"The stored override is returned without evaluating it, or undefined when absent."} -->

### `provide.overrides.get(Component)`

Returns the stored override for the original component.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original object/function component identity. |

**Returns**

**`any | undefined`**. The stored override is returned without evaluating it, or undefined when absent.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label() {
  return null;
}
provide.overrides.set(Label, { label: 'Preview' });
provide.overrides.get(Label);
```

**Notes**

These are native WeakMap operations. set rejects primitive keys with TypeError. Get/has/delete do not match primitive keys. Map changes are observed on a later render.

---

<!-- api: {"name":"provide.overrides.has","signature":"provide.overrides.has(Component)","group":"Provider overrides","type":"boolean","returns":"true means an entry exists, including an entry with a falsy value."} -->

### `provide.overrides.has(Component)`

Determines whether the original component has an override entry.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original object/function component identity. |

**Returns**

**`boolean`**. True means an entry exists, including an entry with a falsy value.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label() {
  return null;
}
provide.overrides.set(Label, { label: 'Preview' });
provide.overrides.has(Label);
```

**Notes**

These are native WeakMap operations. set rejects primitive keys with TypeError. Get/has/delete do not match primitive keys. Map changes are observed on a later render.

---

<!-- api: {"name":"provide.overrides.delete","signature":"provide.overrides.delete(Component)","group":"Provider overrides","type":"boolean","returns":"true means an existing entry was removed. False means no entry existed."} -->

### `provide.overrides.delete(Component)`

Removes an override for the original component.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original object/function component identity. |

**Returns**

**`boolean`**. True means an existing entry was removed. False means no entry existed.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label() {
  return null;
}
provide.overrides.set(Label, { label: 'Preview' });
provide.overrides.delete(Label);
```

**Notes**

These are native WeakMap operations. set rejects primitive keys with TypeError. Get/has/delete do not match primitive keys. Map changes are observed on a later render.

---

<!-- api: {"name":"withEnhancement","signature":"withEnhancement(Component, key?, options?)","group":"Returned factories","type":"React.ElementType","returns":"The returned component applies the configured behaviour when React renders it."} -->

### `withEnhancement(Component, key?, options?)`

Creates a wrapped React component using the configured createEnhancer factory.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original component to wrap. |
| 2 | `key?` | `any` | Enhancement lookup key or direct value interpreted by the configured lookup. |
| 3 | `options?` | `object` | Per-wrapper default/forced props, child props and decoration settings. |

**Returns**

**`React.ElementType`**. The returned component applies the configured behaviour when React renders it.

**Examples**

```javascript
import { createEnhancer } from 'go-react';

const withEnhancement = createEnhancer();
function Label({ children }) {
  return children;
}
const WrappedLabel = withEnhancement(Label);
```

**Notes**

Define the returned component outside render to preserve its identity. See [createEnhancer](#createenhancerconfig) for complete options, defaults, errors and lifecycle callbacks.

---

<!-- api: {"name":"inject","signature":"inject(Component, keysOrOptions?, mapper?, metadata?)","group":"Returned factories","type":"React.ElementType","returns":"The returned component applies the configured behaviour when React renders it."} -->

### `inject(Component, keysOrOptions?, mapper?, metadata?)`

Creates a wrapped React component using the configured createInjector factory.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original component to wrap. |
| 2 | `keysOrOptions?` | `string[] \| string \| object` | Positional selected keys/whole-source alias, or the object-form configuration. Do not combine the object form with positional mapper or metadata arguments. |
| 3 | `mapper?` | `Function` | Optional positional `(retrievedValues, context) => props` mapper. Factory-level mapping takes precedence. |
| 4 | `metadata?` | `any` | Positional wrapper metadata, exposed as context.options. |

**Returns**

**`React.ElementType`**. The returned component applies the configured behaviour when React renders it.

**Examples**

```javascript
import { createInjector } from 'go-react';

const inject = createInjector();
function Label({ children }) {
  return children;
}
const WrappedLabel = inject(Label);
```

**Notes**

Define the returned component outside render to preserve its identity. See [createInjector](#createinjectorconfig) for complete options, defaults, errors and lifecycle callbacks.

---

<!-- api: {"name":"provide","signature":"provide(Component, keysOrOptions?, mapper?, metadata?)","group":"Returned factories","type":"React.ElementType","returns":"The returned component applies the configured behaviour when React renders it."} -->

### `provide(Component, keysOrOptions?, mapper?, metadata?)`

Creates a wrapped React component using the configured createProvide factory.

**Parameters**

| ID | Parameter | Type | Description |
| --- | --- | --- | --- |
| 1 | `Component` | `React.ElementType` | Original component to wrap. |
| 2 | `keysOrOptions?` | `string[] \| string \| object` | Positional selected keys/whole-source alias, or the object-form configuration. Do not combine the object form with positional mapper or metadata arguments. |
| 3 | `mapper?` | `Function` | Optional positional `(retrievedValues, context) => props` mapper. Factory-level mapping takes precedence. |
| 4 | `metadata?` | `any` | Positional wrapper metadata, exposed as context.options. |

**Returns**

**`React.ElementType`**. The returned component applies the configured behaviour when React renders it.

**Examples**

```javascript
import { createProvide } from 'go-react';

const provide = createProvide();
function Label({ children }) {
  return children;
}
const WrappedLabel = provide(Label);
```

**Notes**

Define the returned component outside render to preserve its identity. See [createProvide](#createprovideoptions) for complete options, defaults, errors and lifecycle callbacks.

## Shared behaviour

### Contract comparison

| ID | API family | Traversal / ownership | Merge / result policy |
| --- | --- | --- | --- |
| 1 | `findElement`, `findElements`, existing search helpers | Transparent arrays/iterables. Optional supplied `props.children`. Never rendered output | Original identities/raw keys. Predicates use element encounter indices |
| 2 | `getElementPropValues` | Valid React elements in one level only | Keeps missing/null prop values. No flattening |
| 3 | `FilteredChildren` | One-level entries. Original positional structure | Rejected positions become `null`. Predicate indices are original input positions |
| 4 | `createInjector`, `createEnhancer` | Caller-owned source objects. Source-scoped setup | Shallow defined-value precedence. Later `undefined` does not erase defaults |
| 5 | `createProvide` | Injector source ownership. Factory-scoped component overrides | Override spread first, then the injector's defined-value caller merge |
| 6 | `withPersistence` | Resource-scoped load/save owner | Ordinary loaded-prop spread unless mapped. Injected save callback wins |

### Wrapper refs

`createProvide` forwards caller refs by default. `createInjector`, `createFactory`, `createEnhancer` and `withPersistence` default to `forwardRef: false`. A per-wrapper setting on `provide` or `inject` overrides the factory setting. Supply a boolean when setting `forwardRef`.

1. The caller's ref stays out of ordinary props, including mapper inputs and storage key resolvers. Injection and enhancement callbacks can read an enabled ref separately through `context.ref`.
2. When forwarding is enabled, a non-null caller ref takes precedence. With no caller ref, a nullish ref or forwarding disabled, a ref supplied by mapping, enhancement or loaded props remains available.
3. React handles attachment and cleanup. Use [composeRefs](#composerefsrefs) to combine destinations explicitly. React 18 can warn if you pass a ref to a function wrapper with forwarding disabled.

### Prototype-named data

The library's prop-selection and merge helpers preserve an own `__proto__` field
without invoking a prototype setter. React then copies the element props.
React 18's JSX runtime and the tested React 18/19 `createElement`/`cloneElement`
implementations can treat a top-level `__proto__` prop as a prototype assignment.
It is not a portable React prop name. Keep such keys inside an ordinary named data
prop (for example, injector `{ as: 'record' }`) or rename the field in a mapper
before rendering. This preserves the original record and keeps wrapper props ordinary.

### Server rendering and React Server Components

The package root and component/composition subpaths have a `'use client'` boundary. **Use utility subpaths for functions that must execute in a Server Component.** Create and call composition factories inside client modules rather than attempting to call client exports on the server.

```javascript
// A pure utility can execute in a server module.
import asArray from 'go-react/asArray';
const ids = asArray('item-1');   // => ['item-1']
```

```jsx
'use client';

import createInjector from 'go-react/createInjector';

const inject = createInjector({ dataSource: { greeting: 'Hello' } });
const Greeting = inject(({ greeting }) => <span>{greeting}</span>, ['greeting']);

export default Greeting;
```

Conventional server rendering is separate from React Server Components. Effects do not load persistence data during server rendering. `withPersistence` renders its placeholder until the client effect runs. Lifecycle event emission requires an `Event`/`CustomEvent`-capable environment. The validation scope, including framework tests not run, is recorded in the repository testing guide (`CONTRIBUTING.md`, in the source checkout).

See React's [client-boundary reference](https://react.dev/reference/rsc/use-client) for boundary and serializable-prop rules.
