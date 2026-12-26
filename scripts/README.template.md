# Go React

**JavaScript utilities for composing React components, working with props and inspecting child elements.**

[![Source line coverage](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)](#development)
[![Documentation](https://img.shields.io/badge/docs-{{DOCS_PERCENT}}%25-brightgreen.svg)](docs/API.md)

- **Version:** [{{VERSION}}](CHANGELOG.md)
- **Licence:** [{{LICENSE}}](LICENSE.md)

Build reusable components, inject dependencies as props and apply shared behaviour. Find and filter child elements by type or props without rendering them. Forward supported DOM attributes, combine event handlers and attach multiple refs to the same element.

React is a peer dependency. Runtime dependencies are [events](https://www.npmjs.com/package/events), [go-equality](https://www.npmjs.com/package/go-equality), [go-fns](https://www.npmjs.com/package/go-fns) and [prop-types](https://www.npmjs.com/package/prop-types). TypeScript declarations are not included.

**[View full API documentation](docs/API.md)**

## Contents

{{TOC}}

## Installation

Install this library from a local archive. The [public npm package named go-react](https://registry.npmjs.org/go-react/latest) belongs to a different project.

Run `npm run pack:package` in a [prepared checkout](#development). Copy `.artifacts/go-react-{{VERSION}}.tgz` into your application's `vendor/` directory. Use one of the following commands from the application root.

**npm**

```sh
npm install ./vendor/go-react-{{VERSION}}.tgz
```

**Yarn**

```sh
yarn add go-react@file:./vendor/go-react-{{VERSION}}.tgz
```

Install React and your renderer in the application. For a new browser app, use matching major versions of `react` and `react-dom`. The archive resolves its runtime dependencies from npm.

### Runtime support

| ID | Environment | Requirements |
| --- | --- | --- |
| 1 | React | `{{REACT_PEER}}`. The package tests exercise React 18.3.1 and 19.2.8. |
| 2 | ES modules and CommonJS | Use a loader with package exports support. The build targets Node.js 18 syntax. The root and helper subpaths support named and default ES module imports. |
| 3 | Browser | Bundle with React and your renderer. Creating lifecycle events requires `CustomEvent`. The browser tests run in Chromium, Firefox and WebKit. |
| 4 | Server rendering | Use a matching server renderer. For React Server Components, see [client boundaries](docs/API.md#server-rendering-and-react-server-components). |

The build includes no runtime polyfills. Provide `Promise`, `Symbol.iterator`, `Map`, `Set`, `WeakMap` and `Reflect.apply` in the target environment.

## Usage

### ES modules

```javascript
import React from 'react';
import { createFactory } from 'go-react';

const Notice = createFactory({ default: 'p', warning: 'strong' });
const view = React.createElement(Notice, { variant: 'warning' }, 'Check this');
// Rendering view produces <strong>Check this</strong>.
```

Use named imports for the helpers you need. To access all {{API_COUNT}} named values, use `import GoReact from 'go-react'`. This gives you the same object as `require('go-react')`.

### CommonJS

```javascript
const React = require('react');
const { createFactory } = require('go-react');

const Notice = createFactory({ default: 'p', warning: 'strong' });
const view = React.createElement(Notice, { variant: 'warning' }, 'Check this');
// Rendering view produces <strong>Check this</strong>.
```

### Function subpaths

Each of the {{HELPER_COUNT}} [components and helpers](#api-summary) has a subpath. The two event constants are available from the root.

```javascript
import React from 'react';
import createFactory from 'go-react/createFactory';

const Notice = createFactory({ default: 'p', warning: 'strong' });
const view = React.createElement(Notice, { variant: 'warning' }, 'Check this');
// Rendering view produces <strong>Check this</strong>.
```

CommonJS subpaths return the component or function directly. Root and subpath imports share the same identities. A utility like [asArray](docs/API.md#asarrayvalue) can load without React.

### Browser

Bundle this entry point and include `<div id="root"></div>` in the page. The example mounts the same notice as the module examples.

```javascript
import React from 'react';
import { createRoot } from 'react-dom/client';
import { createFactory } from 'go-react';

const Notice = createFactory({ default: 'p', warning: 'strong' });
const view = React.createElement(Notice, { variant: 'warning' }, 'Check this');
const root = createRoot(document.getElementById('root'));
root.render(view);
```

## Common tasks

| ID | Task | API |
| --- | --- | --- |
| 1 | [Choose a component variant](#choose-a-component-variant) | [`createFactory`](docs/API.md#createfactorycomponentfactories-options) |
| 2 | [Inject dependencies as props](#inject-dependencies-as-props) | [`createProvide`](docs/API.md#createprovideoptions) |
| 3 | [Apply shared component defaults](#apply-shared-component-defaults) | [`createEnhancer`](docs/API.md#createenhancerconfig) |
| 4 | [Show only matching children](#show-only-matching-children) | [`FilteredChildren`](docs/API.md#filteredchildrenprops) |
| 5 | [Find a nested action](#find-a-nested-action) | [`findElementByProp`](docs/API.md#findelementbypropelements-propname-propvalue-options) |
| 6 | [Forward supported DOM props](#forward-supported-dom-props) | [`pickValidDomProps`](docs/API.md#pickvaliddompropsprops-tag) |
| 7 | [Share a ref between owners](#share-a-ref-between-owners) | [`useComposedRefs`](docs/API.md#usecomposedrefsrefs) |
| 8 | [Combine click handlers](#combine-click-handlers) | [`composeEventHandlers`](docs/API.md#composeeventhandlersconsumerhandler-internalhandler-options) |
| 9 | [Recover from a rendering error](#recover-from-a-rendering-error) | [`ErrorBoundary`](docs/API.md#errorboundaryprops) |
| 10 | [Persist an editor](#persist-an-editor) | [`withPersistence`](docs/API.md#withpersistencecomponent-config) |

### Choose a component variant

Use a prop name that fits the component, and choose what happens when its value is unknown. Define the factory outside rendering.

```jsx
import React from 'react';
import { createFactory } from 'go-react';

const Message = createFactory(
  { note: 'p', warning: 'strong' },
  { variantProp: 'tone', defaultVariant: 'note', unknownVariant: 'default' }
);

const view = <Message tone="warning">Check this</Message>;
// Renders <strong>Check this</strong>.
// An omitted or unknown tone uses <p>. The tone prop is not forwarded to the DOM.
```

### Inject dependencies as props

Create `provide` and the wrapper once, outside render. The selected names become props, so the component can also be tested directly.

```jsx
import React from 'react';
import { createProvide } from 'go-react';

const provide = createProvide({ dataSource: { dep1: 'Hello', dep2: 'Ada' } });

export function MyReactComponent({ dep1, dep2 }) {
  return <span>{dep1}, {dep2}</span>;
}

export const Provided = provide(MyReactComponent, ['dep1', 'dep2']);
const view = <Provided />;                 // Renders <span>Hello, Ada</span>.
const preview = <Provided dep2="Sam" />;  // Renders <span>Hello, Sam</span>.
```

A caller can override either prop with a defined value. Passing `undefined` keeps the injected value. Use `['dep1']` for one dependency or `{ as: 'services' }` to pass the entire source as `services`. The wrapper copies the dependency list when you create it.

For React Context, a registry with `resolve(key)`, or a changing store, see [createProvide](docs/API.md#createprovideoptions) and the [subscription adapter](docs/API.md#application-subscription-adapter).

### Apply shared component defaults

Give related controls shared defaults while allowing callers to override them. Use forced props for values the wrapper must retain.

```jsx
import React from 'react';
import { createEnhancer } from 'go-react';

const enhance = createEnhancer({
  context: {
    compact: { defaultProps: { className: 'compact-button', title: 'Open' } }
  }
});
const CompactButton = enhance('button', 'compact', {
  forcedProps: { type: 'button' }
});

const view = (
  <CompactButton title="Details" type="submit">
    Open
  </CompactButton>
);
// Renders a button with class="compact-button", title="Details" and type="button".
```

### Show only matching children

Combine type and prop filters to keep enabled actions. Both conditions must match.

```jsx
import React from 'react';
import { FilteredChildren } from 'go-react';

const view = (
  <FilteredChildren filterByType="button" filterByProps={{ disabled: false }}>
    <button disabled={false}>Save</button>
    <button disabled>Delete</button>
    <span>Hint</span>
  </FilteredChildren>
);
// Renders only the enabled Save button.
```

Filtering examines the supplied children without rendering custom components. See [child filtering](docs/API.md#filteredchildrenprops) for position and key preservation.

### Find a nested action

Enable deep traversal when the desired element is inside another element's supplied children. The result is the original element, so its props and identity remain available.

```jsx
import React from 'react';
import { findElementByProp } from 'go-react';

const saveButton = <button data-action="save">Save</button>;
const children = <section>{saveButton}</section>;
const action = findElementByProp(children, 'data-action', 'save', { deep: true });
// action === saveButton
```

### Forward supported DOM props

Keep internal component options off the rendered input. The filter selects prop names for the specified tag. Validate values separately.

```jsx
import React from 'react';
import { pickValidDomProps } from 'go-react';

function Field(props) {
  return <input {...pickValidDomProps(props, 'input')} />;
}

const fieldProps = { id: 'search', 'aria-label': 'Search', internalState: 1 };
const view = <Field {...fieldProps} />;
// The input receives id and aria-label. The object fieldProps remains unchanged.
```

### Share a ref between owners

A reusable control can expose the same DOM node to its caller and an internal focus handler. Keep the ref slots in a fixed order.

```javascript
import React from 'react';
import { useComposedRefs } from 'go-react';

const Field = React.forwardRef(function Field(props, forwardedRef) {
  const internalRef = React.useRef(null);
  const ref = useComposedRefs(internalRef, forwardedRef);
  return React.createElement('input', { ...props, ref });
});
const fieldRef = React.createRef();
const view = React.createElement(Field, { ref: fieldRef, 'aria-label': 'Label' });
// After mounting view, fieldRef.current is the input node.
```

See [ref composition](docs/API.md#composerefsrefs) for React 18/19 cleanup and attachment-failure rules, and the [focus-control example](docs/API.md#usecomposedrefsrefs) for a complete interaction.

### Combine click handlers

Let a caller handle the event before the component's internal action. Calling `preventDefault()` cancels that internal action by default.

```jsx
import React from 'react';
import { composeEventHandlers } from 'go-react';

function MenuButton({ onClick }) {
  const [open, setOpen] = React.useState(false);
  return (
    <button type="button" aria-expanded={open} onClick={composeEventHandlers(onClick, () => setOpen(true))}>
      Open menu
    </button>
  );
}

const view = <MenuButton onClick={(event) => event.preventDefault()} />;
// Clicking this button leaves aria-expanded="false".
// Without cancellation, clicking sets aria-expanded="true".
```

### Recover from a rendering error

Show a fallback for a failed child render. Changing a value in `resetKeys` clears the error so corrected input can render.

```jsx
import React from 'react';
import { ErrorBoundary } from 'go-react';

function Preview({ text }) {
  if (!text) throw new Error('Text is required');
  return <p>{text}</p>;
}

function SafePreview({ text }) {
  return (
    <ErrorBoundary resetKeys={[text]} fallback={<p role="alert">Preview unavailable</p>}>
      <Preview text={text} />
    </ErrorBoundary>
  );
}

const view = <SafePreview text="" />;
// Renders the fallback. Rerender with text="Ready" to show the preview.
```

### Persist an editor

In a browser, load a note from local storage and save it when the field loses focus. The injected save callback resolves to a success flag, which the editor displays.

```jsx
import React from 'react';
import { withPersistence } from 'go-react';

function Editor({ text = '', onSave }) {
  const [status, setStatus] = React.useState('');
  return (
    <>
      <textarea
        aria-label="Note"
        defaultValue={text}
        onBlur={async (event) => {
          const saved = await onSave({ text: event.currentTarget.value });
          setStatus(saved ? 'Saved' : 'Could not save');
        }}
      />
      <output>{status}</output>
    </>
  );
}

const SavedEditor = withPersistence(Editor, {
  storageKey: 'note',
  load: (key) => JSON.parse(localStorage.getItem(key) ?? '{}'),
  save: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
  placeholder: <p>Loading note…</p>,
  errorFallback: ({ retry }) => <button onClick={retry}>Retry loading</button>
});

const view = <SavedEditor />;
```

Every editor needs a `storageKey`. Use a stable, nonblank string for one record or a function such as `storageKey: ({ id }) => 'note:' + id` for multiple records.

The editor receives `onSave(data)` by default. Consume it before spreading props onto a DOM element. Use `onSaveProp` to choose another name. See [keyed editors](docs/API.md#withpersistencecomponent-config) for switching notes and reporting errors.

## API summary

See the **[full API documentation](docs/API.md)** for parameters,
return values, errors and examples.

{{API_SUMMARY}}

## Behaviour

1. **Child searches** inspect the elements you supply. Arrays and iterables are transparent. Pass `{ deep: true }` to visit nested `props.children`. Supply finite, acyclic input. [Traversal and cleanup](docs/API.md#findelementbypropelements-propname-propvalue-options) covers early exits and iterator errors.
2. **Filtering** leaves rejected array positions as `null` so surviving children can retain their state. Removed children unmount. Use [stable keys](docs/API.md#filteredchildrenprops) when the list itself changes.
3. **Prop precedence** depends on the wrapper. Injectors and enhancers merge defined values. Persistence spreads loaded props over caller props, then sets the save callback. See the [comparison](docs/API.md#contract-comparison) and [component overrides](docs/API.md#mapping-merges-and-limits).
4. **Subscriptions and resources** belong to their source or storage key. A changed source releases the previous subscription. A changed storage key remounts the editor. Define wrapper types outside render to preserve component identity.
5. **DOM forwarding** filters prop names. `Container` accepts explicit `rootProps` outside that filter. Validate values separately and keep [prototype-named fields](docs/API.md#prototype-named-data) inside a named data prop.
6. **Render callbacks** run synchronously. Use a component such as [ErrorBoundary's FallbackComponent](docs/API.md#errorboundaryprops) when a fallback needs hooks.
7. **Ref forwarding** defaults to `true` for `createProvide` and `false` for `createInjector`, `createFactory`, `createEnhancer` and `withPersistence`. Set `forwardRef: true` to pass a caller ref through those wrappers on React 18 and 19. See [ref precedence](docs/API.md#wrapper-refs).

## TypeScript

This package ships JavaScript without declaration files. Type the props of the unwrapped component in your application and provide a local module declaration for the helpers you use. The [API reference](docs/API.md) describes the runtime contracts.

For TypeScript projects targeting Node.js, use `Node16` or `NodeNext` module resolution for [helper subpaths](#function-subpaths). Enable `esModuleInterop` for default imports compiled to CommonJS.

## Performance

Use a [first-match search](docs/API.md#findelementelements-predicate-options) when you only need one element. Object filters use [deep equality](docs/API.md#findelementsbypropselements-props-options) on selected values. A predicate that checks an ID can avoid comparing two large objects.

Run `npm run benchmark` after building to compare search, prop processing and server rendering against the fixed benchmark fixture. See the [benchmark workloads and historical measurements](https://github.com/fishgoldworks/go-react/blob/main/docs/project-performance.md).

## Development

Use Node.js 22 or 24 and Corepack with the pinned Yarn release. Run these commands from the source checkout.

```sh
corepack yarn install --immutable
npm run build
npm test
npm run verify
```

Edit `scripts/README.template.md` and `scripts/API.template.md`, then run `npm run docs` to regenerate both documents. See the [contributor guide](https://github.com/fishgoldworks/go-react/blob/main/CONTRIBUTING.md) for setup and verification instructions.

`npm run build` writes the consumer package to `package/`. The development root is private. `npm run verify` checks the build, generated docs, source coverage and installed archive. `npm run verify:all` adds the React 18 and 19 matrix, browser tests in Chromium, Firefox and WebKit, and targeted mutation tests. Install those browsers first with `corepack yarn playwright install chromium firefox webkit`.

The **coverage** badge measures executable source lines exercised by `npm run coverage`. The **docs** badge measures the share of public exports, methods and returned helpers with checked reference entries. Neither measure covers every possible use.

## Further reading

1. [Full API documentation](docs/API.md) covers parameters, returns, errors and examples.
2. [Changelog](CHANGELOG.md) lists changes by version.

## Licence

Licensed under the [MIT licence](LICENSE.md).
