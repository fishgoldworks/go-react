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

Use named imports for the components and helpers you need.

```javascript
import React from 'react';
import { createFactory } from 'go-react';

const Notice = createFactory({ default: 'p', warning: 'strong' });
const view = React.createElement(Notice, { variant: 'warning' }, 'Check this');
// Rendering view produces <strong>Check this</strong>.
```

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
| 1 | [Render a contact method](#render-a-contact-method) | [`createFactory`](docs/API.md#createfactorycomponentfactories-options) |
| 2 | [Inject dependencies as props](#inject-dependencies-as-props) | [`createProvide`](docs/API.md#createprovideoptions) |
| 3 | [Apply shared component defaults](#apply-shared-component-defaults) | [`createEnhancer`](docs/API.md#createenhancerconfig) |
| 4 | [Show only matching children](#show-only-matching-children) | [`FilteredChildren`](docs/API.md#filteredchildrenprops) |
| 5 | [Find a nested action](#find-a-nested-action) | [`findElementByProp`](docs/API.md#findelementbypropelements-propname-propvalue-options) |
| 6 | [Collect labels from child components](#collect-labels-from-child-components) | [`findElementsByType`](docs/API.md#findelementsbytypeelements-type-options), [`getElementPropValues`](docs/API.md#getelementpropvalueselements-propname) |
| 7 | [Forward supported DOM props](#forward-supported-dom-props) | [`pickValidDomProps`](docs/API.md#pickvaliddompropsprops-tag) |
| 8 | [Share a ref between owners](#share-a-ref-between-owners) | [`useComposedRefs`](docs/API.md#usecomposedrefsrefs) |
| 9 | [Combine click handlers](#combine-click-handlers) | [`composeEventHandlers`](docs/API.md#composeeventhandlersconsumerhandler-internalhandler-options) |
| 10 | [Recover from a rendering error](#recover-from-a-rendering-error) | [`ErrorBoundary`](docs/API.md#errorboundaryprops) |
| 11 | [Persist an editor](#persist-an-editor) | [`withPersistence`](docs/API.md#withpersistencecomponent-config) |

### Render a contact method

Use `channel` to turn email addresses and phone numbers into links. A missing or unknown channel falls back to plain text. Define `Contact` outside render so the component keeps its identity.

```jsx
import React from 'react';
import { createFactory } from 'go-react';

const Contact = createFactory(
  {
    email: ({ value }) => <a href={`mailto:${value}`}>{value}</a>,
    phone: ({ value }) => <a href={`tel:${value}`}>{value}</a>,
    text: ({ value }) => <span>{value}</span>
  },
  {
    variantProp: 'channel',
    defaultVariant: 'text',
    unknownVariant: 'default'
  }
);

const email = <Contact channel="email" value="help@example.com" />;
const phone = <Contact channel="phone" value="+12025550123" />;
const name = <Contact value="Reception" />;
const chat = <Contact channel="chat" value="@support" />;
```

Each example renders the corresponding line of HTML.

```html
<a href="mailto:help@example.com">help@example.com</a>
<a href="tel:+12025550123">+12025550123</a>
<span>Reception</span>
<span>@support</span>
```

### Inject dependencies as props

Give a price tag the application's currency and formatter. Create `provide` and the wrapper once, outside render.

```jsx
import React from 'react';
import { createProvide } from 'go-react';

const provide = createProvide({
  dataSource: {
    currency: 'NZD',
    formatPrice: (amount, currency) => `${currency} ${amount.toFixed(2)}`
  }
});

export function Price({ amount, currency, formatPrice }) {
  return <span>{formatPrice(amount, currency)}</span>;
}

export const PriceTag = provide(Price, ['currency', 'formatPrice']);

const price = <PriceTag amount={15} />;                   // NZD 15.00
const preview = <PriceTag amount={15} currency="AUD" />;  // AUD 15.00
```

A caller can override either dependency. Passing `undefined` keeps the injected value. You can also test `Price` directly by passing all three props.

See [createProvide](docs/API.md#createprovideoptions) for other selection forms, React Context and registry lookup. For a changing store, see the [subscription adapter](docs/API.md#application-subscription-adapter).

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

Keep enabled buttons, including those with no `disabled` prop. An object filter such as `{ disabled: false }` matches only an explicit `false`.

```jsx
import React from 'react';
import { FilteredChildren } from 'go-react';

const view = (
  <FilteredChildren filterByType="button" filterByProps={({ disabled }) => !disabled}>
    <button>Save</button>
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

### Collect labels from child components

Build a list of tab labels from the supplied children. Select only `Tab` elements so the hint is skipped.

```jsx
import React from 'react';
import { findElementsByType, getElementPropValues } from 'go-react';

function Tab({ children }) {
  return <section>{children}</section>;
}

const children = [
  <Tab key="overview" label="Overview">Overview content</Tab>,
  <span key="hint">Additional information</span>,
  <Tab key="settings" label="Settings">Settings content</Tab>
];

const tabs = findElementsByType(children, Tab);
const labels = getElementPropValues(tabs, 'label');
// labels => ['Overview', 'Settings']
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

Give a search field its own **Focus** button while letting the caller focus the same input through `inputRef`.

```jsx
import React from 'react';
import { useComposedRefs } from 'go-react';

const SearchInput = React.forwardRef(function SearchInput(props, forwardedRef) {
  const internalRef = React.useRef(null);
  const ref = useComposedRefs(internalRef, forwardedRef);

  return (
    <>
      <input {...props} ref={ref} />
      <button type="button" onClick={() => internalRef.current?.focus()}>
        Focus
      </button>
    </>
  );
});

const inputRef = React.createRef();
const view = <SearchInput ref={inputRef} aria-label="Search" />;
// After clicking Focus, document.activeElement === inputRef.current.
```

Keep the number and order of refs fixed across renders. See [optional refs](docs/API.md#usecomposedrefsrefs) and [ref cleanup in React 18 and 19](docs/API.md#composerefsrefs).

### Combine click handlers

Let the caller handle a click before the button toggles delivery details. Calling `event.preventDefault()` cancels the toggle by default.

```jsx
import React from 'react';
import { composeEventHandlers } from 'go-react';

function Details({ onClick }) {
  const [open, setOpen] = React.useState(false);
  const toggle = () => setOpen(value => !value);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={composeEventHandlers(onClick, toggle)}
      >
        Delivery details
      </button>
      {open && <p>Delivery tomorrow</p>}
    </>
  );
}

const normal = <Details />;
const cancelled = <Details onClick={event => event.preventDefault()} />;
```

Click **Delivery details** in `normal` to show or hide “Delivery tomorrow”. In `cancelled`, the details stay hidden.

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
        onChange={() => setStatus('')}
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
  errorFallback: ({ retry }) => <button type="button" onClick={retry}>Retry loading</button>
});

const view = <SavedEditor />;
```

Type “Buy milk”, move focus away from the editor and wait for “Saved”. Reload the page to restore the note. Editing again clears the status until the next save.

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
