// Execute the generated README and API reference snippets.
import fs from 'node:fs';
import { EventEmitter } from 'events';
import React from 'react';
import path from 'node:path';
import { transformSync } from '@babel/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const readme = fs.readFileSync(path.join(__dirname, '../README.md'), 'utf8').replace(/\r\n/g, '\n');
const reference = fs.readFileSync(path.join(__dirname, '../docs/API.md'), 'utf8').replace(/\r\n/g, '\n');
function example(heading, index, expression, dependencies = {}, document = reference) {
  const signature = [...document.matchAll(/^### ([^\n]+)$/gm)].find(([, title]) => {
    const label = title.startsWith('`') && title.endsWith('`') ? title.slice(1, -1) : title;
    return label === heading || label.startsWith(heading + '(') || label.startsWith('new ' + heading + '(');
  });
  if (!signature) throw new Error(`Missing documentation section ${heading}`);
  const marker = `\n### ${signature[1]}\n`;
  const start = document.indexOf(marker);
  const body = document.slice(start + marker.length);
  const next = body.search(/\n#{2,3} /);
  const section = next < 0 ? body : body.slice(0, next);
  const snippets = [...section.matchAll(/```(?:javascript|jsx)\n([\s\S]*?)```/g)].map((match) => match[1]);
  if (!snippets[index]) throw new Error(`Missing Docs example ${heading}[${index}]`);
  const { code } = transformSync(`${snippets[index]}\nmodule.exports = (${expression});`, {
    filename: path.join(__dirname, '../readme-example.jsx'),
    configFile: path.join(__dirname, '../babel.config.cjs')
  });
  const module = { exports: {} };
  const load = (name) =>
    Object.prototype.hasOwnProperty.call(dependencies, name) ? dependencies[name] : require(name);
  new Function('require', 'module', 'exports', code)(load, module, module.exports);
  return module.exports;
}
afterEach(() => {
  cleanup();
  localStorage.clear();
  jest.restoreAllMocks();
});

test.each([
  ['EventComponent', 0, 'view', 'Ready'],
  ['FilteredChildren', 0, 'view', 'Kept'],
  ['FilteredChildren', 1, 'view', 'FirstSecond'],
  ['ErrorBoundary', 0, 'view', 'Profile'],
  ['createEnhancer', 0, 'view', 'Save'],
  ['createEnhancer', 1, 'view', 'Important'],
  ['createInjector', 0, 'view', 'Hello, Guest'],
  ['createInjector', 1, 'view', 'Michael'],
  ['createInjector', 2, 'view', 'Hello, Michael'],
  ['createFactory', 0, 'normal', 'Saved'],
  ['createFactory', 0, 'warning', 'Please check your details.'],
  ['createFactory', 1, 'view', 'Settings'],
  ['createDecorator', 0, 'view', 'Hello'],
  ['createDecorator', 1, 'view', 'Hello']
])('Docs %s example %i renders its documented output', (heading, index, expression, expected) => {
  const view = example(heading, index, expression);
  const { container } = render(view);
  expect(container.textContent).toBe(expected);
});
test('Docs Container example exposes the documented child helpers after mounting', () => {
  jest.spyOn(console, 'log').mockImplementation(() => {}); // Suppress only the example's intentional demonstration output.
  const { view, containerRef } = example('Container', 0, '({ view, containerRef })');
  render(view);
  expect(containerRef.current.getChildren().length).toBe(2);
  expect(containerRef.current.getChildById('save').type).toBe('button');
});
test('Docs controller example updates the mounted DynamicComponent', () => {
  const { view, controller } = example('DynamicComponent', 0, '({ view, controller })');
  render(view);
  expect(screen.getByText('Ready')).toBeInTheDocument();
  act(() => controller.show('Verified update'));
  expect(screen.getByText('Verified update')).toBeInTheDocument();
});
test('Docs persistence example loads and saves a note using the documented callback', async () => {
  localStorage.setItem('notes', JSON.stringify({ text: 'Loaded note' }));
  render(example('withPersistence', 0, 'view'));
  const editor = await screen.findByRole('textbox');
  expect(editor.value).toBe('Loaded note');
  fireEvent.change(editor, { target: { value: 'Saved note' } });
  await act(async () => fireEvent.blur(editor));
  expect(JSON.parse(localStorage.getItem('notes'))).toEqual({ text: 'Saved note' });
});
test.each([
  ['asArray', 'asArray(items) === items'],
  ['findElementByProp', "findElementByProp([first, second], 'key', 'second') === second"],
  ['findElementsByProps', "findElementsByProps([first, second], { key: 'b' })[0] === second"],
  ['findElementsByType', "findElementsByType(children, 'li')[0] === host"],
  ['getElementPropValue', "getElementPropValue(element, 'ref') === ref"],
  ['getElementPropValues', "getElementPropValues([first, second], 'key').join(',') === 'a,b'"],
  ['isValidDomProp', "isValidDomProp('defaultChecked', 'input')"],
  ['pickValidDomProps', "Object.keys(pickValidDomProps({ id: 'name', internalState: 1 }, 'input')).join(',') === 'id'"],
  ['pickElementProps', 'pickElementProps(props, Card) === props'],
  ['COMPONENT_EVENT_TYPES', "COMPONENT_EVENT_TYPES.UPDATE === 'update'"],
  ['ERROR_BOUNDARY_EVENT_TYPES', "ERROR_BOUNDARY_EVENT_TYPES.CATCH === 'catch'"]
])('Docs %s example executes against the public exports', (heading, expression) => {
  expect(example(heading, 0, expression)).toBe(true);
});

// Execute the Documentation's keyed editable-list example through filtering changes.
test('Docs FilteredChildren keyed fields preserve a surviving user edit', () => {
  const { EditableFields, fields, view } = example('FilteredChildren', 2, '({ EditableFields, fields, view })');
  const rendered = render(view);
  const family = screen.getByRole('textbox', { name: 'Family name' });
  fireEvent.change(family, { target: { value: 'Edited family name' } });
  rendered.rerender(<EditableFields fields={fields.map((field) => ({ ...field, visible: field.id === 'family' }))} />);
  expect(screen.queryByRole('textbox', { name: 'Given name' })).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Family name' })).toBe(family);
  expect(family.value).toBe('Edited family name');
});

// Execute each added API example from Documentation, not a separate lookalike.
test.each([
  ['composeRefs', 'attached && objectRef.current === null && seen[0] === handle && seen[1] === null'],
  ['composeEventHandlers', "calls.join(',') === 'consumer'"],
  ['findElement', 'firstEnabled === enabled'],
  ['findElements', 'actions.length === 2 && actions[0] === button && actions[1] === link']
])('Docs %s addition executes its actual documented snippet', (heading, expression) => {
  expect(example(heading, 0, expression)).toBe(true);
});
test('Docs useComposedRefs shares a DOM node for public and internal focus', () => {
  const { view, inputRef } = example('useComposedRefs', 0, '({ view, inputRef })');
  render(view);
  expect(inputRef.current).toBe(screen.getByRole('textbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
  expect(document.activeElement).toBe(inputRef.current);
});
test.each([
  ['createInjector', 3, 'Hello, Ada'],
  ['createInjector', 4, 'A-1']
])('Docs %s object-overload example %i renders', (heading, index, expected) => {
  render(example(heading, index, 'view'));
  expect(screen.getByText(expected)).toBeInTheDocument();
});
test('Docs createFactory host-variant example forwards the ref', () => {
  const { view, inputRef } = example('createFactory', 2, '({ view, inputRef })');
  render(view);
  expect(inputRef.current).toBe(screen.getByRole('textbox'));
  expect(inputRef.current.value).toBe('Ada');
});
test('Docs ErrorBoundary component fallback uses hooks and recovers for another document', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { view, DocumentPanel } = example('ErrorBoundary', 1, '({ view, DocumentPanel })');
  const rendered = render(view);
  fireEvent.click(screen.getByRole('button', { name: 'Details' }));
  expect(screen.getByText('Document could not be rendered')).toBeInTheDocument();
  rendered.rerender(<DocumentPanel documentId="second" broken={false} />);
  expect(screen.getByText('Document ready')).toBeInTheDocument();
});
test('Docs keyed persistence maps and saves the right document', async () => {
  const { view, documents, PersistedEditor } = example('withPersistence', 1, '({ view, documents, PersistedEditor })');
  const rendered = render(view);
  const input = await screen.findByRole('textbox');
  expect(input.value).toBe('Saved document');
  fireEvent.change(input, { target: { value: 'Edited document' } });
  await act(async () => fireEvent.blur(input));
  expect(documents.get('document:1')).toEqual({ text: 'Edited document' });
  await act(async () => rendered.rerender(<PersistedEditor documentId="2" />));
  expect(screen.getByRole('textbox').value).toBe('');
});

test.each([
  [0, 'view', 'Hello, Ada'],
  [1, 'view', 'Ada'],
  [2, 'view', 'Hello'],
  [2, 'explicitView', 'Hello'],
  [3, 'view', 'Preview']
])('Docs createProvide example %i renders %s', (index, expression, expected) => {
  const { container } = render(example('createProvide', index, expression));
  expect(container.textContent).toBe(expected);
});

test('Docs unwrapped account component accepts public props without a provider', () => {
  const AccountSummary = example('createProvide', 1, 'AccountSummary');
  const { container } = render(<AccountSummary account={{ name: 'Isolated' }} />);
  expect(container.textContent).toBe('Isolated');
});

test('Docs snapshot bridge catches a store update between render and subscription', () => {
  const { StateProvider, createStateStore, provide } = example(
    'createProvide',
    4,
    '({ StateProvider, createStateStore, provide })'
  );
  const store = createStateStore({ label: 'first' });
  const initial = store.getSnapshot();
  expect(store.getSnapshot()).toBe(initial);
  const StateLabel = provide(({ state }) => <span>{state.label}</span>, ['state']);
  function UpdateDuringMount() {
    React.useLayoutEffect(() => {
      store.setState({ label: 'during mount' });
    }, []);
    return null;
  }
  const mounted = render(
    <React.StrictMode>
      <StateProvider store={store}>
        <StateLabel />
        <UpdateDuringMount />
      </StateProvider>
    </React.StrictMode>
  );
  expect(mounted.container.textContent).toBe('during mount');
  expect(initial.state.label).toBe('first');
  expect(store.getServerSnapshot()).toBe(initial);
  act(() => store.setState({ label: 'later' }));
  expect(mounted.container.textContent).toBe('later');
  const later = store.getSnapshot();
  act(() => store.setState(later.state));
  expect(store.getSnapshot()).toBe(later);
});

test('Docs snapshot bridge replaces the source and releases each subscription', () => {
  const { StateProvider, createStateStore, provide } = example(
    'createProvide',
    4,
    '({ StateProvider, createStateStore, provide })'
  );
  const first = createStateStore({ label: 'first' });
  const second = createStateStore({ label: 'second' });
  const releases = [];
  for (const store of [first, second]) {
    const subscribe = store.subscribe;
    store.subscribe = jest.fn((listener) => {
      const release = jest.fn(subscribe(listener));
      releases.push(release);
      return release;
    });
  }
  const StateLabel = provide(({ state }) => <span>{state.label}</span>, ['state']);
  const mounted = render(
    <StateProvider store={first}>
      <StateLabel />
    </StateProvider>
  );
  mounted.rerender(
    <StateProvider store={second}>
      <StateLabel />
    </StateProvider>
  );
  expect(releases[0]).toHaveBeenCalledTimes(1);
  expect(mounted.container.textContent).toBe('second');
  act(() => first.setState({ label: 'obsolete' }));
  expect(mounted.container.textContent).toBe('second');
  act(() => second.setState({ label: 'current' }));
  expect(mounted.container.textContent).toBe('current');
  expect(first.subscribe).toHaveBeenCalledTimes(1);
  expect(second.subscribe).toHaveBeenCalledTimes(1);
  mounted.unmount();
  expect(releases[1]).toHaveBeenCalledTimes(1);
});

test('the helper subpath renders the same selected variant', () => {
  render(example('Function subpaths', 0, 'view', {}, readme));
  expect(screen.getByText('Check this').tagName).toBe('STRONG');
});

test('Docs CommonJS starting example renders the selected variant', () => {
  render(example('CommonJS', 0, 'view', {}, readme));
  expect(screen.getByText('Check this').tagName).toBe('STRONG');
});

test.each(['on', 'off', 'once', 'getEventContext'])(
  'Docs EventComponent.%s attached method executes',
  (name) => {
    const expression =
      name === 'getEventContext'
        ? 'component.getEventContext() === context'
        : 'component.' + name + "('change', handler) === component";
    expect(example('EventComponent.' + name, 0, expression)).toBe(true);
  }
);

test('the event example removes both listeners before reusing the event', () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  const { component, event } = example('EventComponent', 1, '({ component, event })');
  expect(component.notifyEvent(event)).toBe(event);
  expect(log.mock.calls).toEqual([['Hello', 'notes'], ['First change']]);
});

test('the standalone container looks up the original child by its key and id', () => {
  const { container, child } = example('Container', 2, '({ container, child })');
  expect(container.getChildByKey('name')).toBe(child);
  expect(container.getChildById('name')).toBe(child);
});

test.each([
  ['getChildAt', 'getChildAt(0)'],
  ['getChildByKey', "getChildByKey('name')"],
  ['getChildById', "getChildById('name')"],
  ['getChildrenByType', "getChildrenByType('input')[0]"],
  ['getChildren', 'getChildren()[0]']
])('Docs Container.%s returns the documented child', (name, call) => {
  expect(example('Container.' + name, 0, 'container.' + call + ' === child')).toBe(true);
});

test('the event notification example reuses the original event', () => {
  const { component, event } = example('EventComponent.notifyEvent', 0, '({ component, event })');
  expect(component.notifyEvent(event)).toBe(event);
  expect(event.detail.value).toBe('Hello');
});

test('manually resetting a healthy boundary keeps its child', () => {
  const { view, boundaryRef } = example('ErrorBoundary.reset', 0, '({ view, boundaryRef })');
  render(view);
  act(() => boundaryRef.current.reset());
  expect(screen.getByText('Ready')).toBeInTheDocument();
});

test.each(['inject', 'provide', 'withEnhancement'])('%s wraps the documented Label', name => {
  const WrappedLabel = example(name, 0, 'WrappedLabel');
  render(<WrappedLabel>Label text</WrappedLabel>);
  expect(screen.getByText('Label text')).toBeInTheDocument();
});

test.each([
  ['set', 'Updated'],
  ['get', 'Preview'],
  ['has', 'Preview'],
  ['delete', undefined]
])('provide.overrides.%s leaves the expected override', (method, label) => {
  const { provide, Label } = example('provide.overrides.' + method, 0, '({ provide, Label })');
  expect(provide.overrides.get(Label)?.label).toBe(label);
  expect(provide.overrides.has(Label)).toBe(label !== undefined);
});

test('the server utility and client wrapper subpaths work as shown', () => {
  const title = 'Server rendering and React Server Components';
  expect(example(title, 0, 'ids')).toEqual(['item-1']);
  const Greeting = example(title, 1, 'Greeting');
  render(<Greeting />);
  expect(screen.getByText('Hello')).toBeInTheDocument();
});

test('Docs provide.overrides methods update and inspect the documented map', () => {
  const { provide, Label } = example('provide.overrides', 0, '({ provide, Label })');
  expect(provide.overrides.has(Label)).toBe(true);
  expect(provide.overrides.get(Label)).toEqual({ label: 'Preview' });
  expect(provide.overrides.delete(Label)).toBe(true);
  expect(provide.overrides.has(Label)).toBe(false);
});

test('Docs ES module starter renders the same selected variant', () => {
  render(example('ES modules', 0, 'view', {}, readme));
  expect(screen.getByText('Check this').tagName).toBe('STRONG');
});

test('the injection example selects both props and accepts a caller override', () => {
  const { view, preview, Provided } = example('Inject dependencies as props', 0, '({ view, preview, Provided })', {}, readme);
  const result = render(view);
  expect(result.container.textContent).toBe('Hello, Ada');
  result.rerender(preview);
  expect(result.container.textContent).toBe('Hello, Sam');
  result.rerender(<Provided dep2={undefined} />);
  expect(result.container.textContent).toBe('Hello, Ada');
});

test('Docs common task shares the mounted input with the caller', () => {
  const { view, fieldRef } = example('Share a ref between owners', 0, '({ view, fieldRef })', {}, readme);
  render(view);
  expect(fieldRef.current).toBe(screen.getByRole('textbox', { name: 'Label' }));
});

test('Docs bundled browser starter mounts the same selected variant', () => {
  const host = document.createElement('div');
  host.id = 'root';
  document.body.appendChild(host);
  let root;
  act(() => {
    root = example('Browser', 0, 'root', {}, readme);
  });
  expect(host.querySelector('strong').textContent).toBe('Check this');
  act(() => root.unmount());
  host.remove();
});

test.each([
  ['warning', 'STRONG'],
  ['missing', 'P'],
  [undefined, 'P']
])('Docs common task selects tone %s with a default fallback', (tone, tag) => {
  const Message = example('Choose a component variant', 0, 'Message', {}, readme);
  render(<Message tone={tone}>Check this</Message>);

  const message = screen.getByText('Check this');
  expect(message.tagName).toBe(tag);
  expect(message).not.toHaveAttribute('tone');
});

test('Docs common task combines shared defaults, caller props and forced props', () => {
  render(example('Apply shared component defaults', 0, 'view', {}, readme));

  const button = screen.getByRole('button', { name: 'Open' });
  expect(button).toHaveClass('compact-button');
  expect(button).toHaveAttribute('title', 'Details');
  expect(button).toHaveAttribute('type', 'button');
});

test('Docs common task renders only matching enabled buttons', () => {
  render(example('Show only matching children', 0, 'view', {}, readme));

  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  expect(screen.queryByText('Delete')).not.toBeInTheDocument();
  expect(screen.queryByText('Hint')).not.toBeInTheDocument();
});

test('Docs common task finds the original nested action', () => {
  const { action, saveButton } = example('Find a nested action', 0, '({ action, saveButton })', {}, readme);

  expect(action).toBe(saveButton);
  expect(action.props.children).toBe('Save');
});

test('Docs common task filters internal props before forwarding to the DOM', () => {
  const { view, fieldProps } = example('Forward supported DOM props', 0, '({ view, fieldProps })', {}, readme);
  render(view);

  const input = screen.getByRole('textbox', { name: 'Search' });
  expect(input).toHaveAttribute('id', 'search');
  expect(input).not.toHaveAttribute('internalstate');
  expect(fieldProps.internalState).toBe(1);
});

test('Docs common task lets a caller cancel the internal click action', () => {
  render(example('Combine click handlers', 0, 'view', {}, readme));
  const button = screen.getByRole('button', { name: 'Open menu' });
  fireEvent.click(button);

  expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('Docs common task runs the internal click action when it is not canceled', () => {
  const MenuButton = example('Combine click handlers', 0, 'MenuButton', {}, readme);
  const onClick = jest.fn();
  render(<MenuButton onClick={onClick} />);
  const button = screen.getByRole('button', { name: 'Open menu' });
  fireEvent.click(button);

  expect(onClick).toHaveBeenCalledTimes(1);
  expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('Docs common task recovers from a render error when the input changes', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { view, SafePreview } = example('Recover from a rendering error', 0, '({ view, SafePreview })', {}, readme);
  const mounted = render(view);
  expect(screen.getByRole('alert')).toHaveTextContent('Preview unavailable');

  mounted.rerender(<SafePreview text="Ready" />);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Ready')).toBeInTheDocument();
});

test('Docs common task loads and saves an editor using browser storage', async () => {
  localStorage.setItem('note', JSON.stringify({ text: 'Saved note' }));
  render(example('Persist an editor', 0, 'view', {}, readme));
  const input = await screen.findByRole('textbox', { name: 'Note' });
  expect(input.value).toBe('Saved note');

  fireEvent.change(input, { target: { value: 'Edited note' } });
  await act(async () => fireEvent.blur(input));
  expect(JSON.parse(localStorage.getItem('note'))).toEqual({ text: 'Edited note' });
  expect(screen.getByText('Saved')).toBeInTheDocument();
});

test('Docs common task retries a failed editor load after storage is corrected', async () => {
  const report = jest.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.setItem('note', 'invalid JSON');
  render(example('Persist an editor', 0, 'view', {}, readme));
  const retry = await screen.findByRole('button', { name: 'Retry loading' });

  localStorage.setItem('note', JSON.stringify({ text: 'Restored note' }));
  await act(async () => fireEvent.click(retry));
  expect(screen.getByRole('textbox', { name: 'Note' }).value).toBe('Restored note');
  expect(report).toHaveBeenCalledTimes(1);
  expect(report.mock.calls[0][0]).toBe('Persistence load failed for note.');
  expect(report.mock.calls[0][1].name).toBe('SyntaxError');
});

test('Docs common task reports a failed editor save without discarding stored data', async () => {
  const report = jest.spyOn(console, 'error').mockImplementation(() => {});
  const failure = new Error('Storage is unavailable');
  localStorage.setItem('note', JSON.stringify({ text: 'Saved note' }));
  render(example('Persist an editor', 0, 'view', {}, readme));
  const input = await screen.findByRole('textbox', { name: 'Note' });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw failure;
  });

  fireEvent.change(input, { target: { value: 'Unsaved edit' } });
  await act(async () => fireEvent.blur(input));
  expect(screen.getByText('Could not save')).toBeInTheDocument();
  expect(report).toHaveBeenCalledTimes(1);
  expect(report).toHaveBeenCalledWith('Persistence save failed for note.', failure);
  expect(JSON.parse(localStorage.getItem('note'))).toEqual({ text: 'Saved note' });
});

test('Docs native form example retains the external submitter and its overrides', () => {
  const { container } = render(example('Container', 1, 'view'));
  const form = container.querySelector('form');
  const button = screen.getByRole('button', { name: 'Preview' });
  expect(form.contains(button)).toBe(false);
  expect(button.form).toBe(form);
  expect(button).toHaveAttribute('formaction', '/preview');
  expect(button).toHaveAttribute('formmethod', 'post');
  expect(screen.getByRole('textbox', { name: 'Code' })).toHaveAttribute('inputmode', 'numeric');
  expect(screen.getByRole('textbox', { name: 'Code' })).toHaveAttribute('enterkeyhint', 'next');
});

test('Docs fixed decorator order stays unchanged when JSX props are reordered', () => {
  const { first, reordered } = example('createDecorator', 2, '({ first, reordered })');
  const view = render(first);
  const frame = view.container.querySelector('strong > section');
  expect(frame).not.toBeNull();
  view.rerender(reordered);
  expect(view.container.querySelector('strong > section')).toBe(frame);
  expect(frame).toHaveTextContent('Hello');
});

test('API application adapter subscribes only to explicit state and disposes the original bus', () => {
  const AppContext = React.createContext(null);
  const provide = example('createProvide', 5, 'provide', { '@/contexts/AppContext': AppContext });
  const firstBus = new EventEmitter();
  const laterBus = new EventEmitter();
  const data = { state: { label: 'first' }, eventBus: firstBus };
  const registry = { resolve(key) { return data[key]; } };
  const StateLabel = provide(({ state }) => <span>{state.label}</span>, ['state']);
  const Alias = provide(() => null, 'services');
  const Unselected = provide(() => null);
  const tree = <AppContext.Provider value={registry}><StateLabel /><Alias /><Unselected /></AppContext.Provider>;
  const mounted = render(tree);
  expect(mounted.container.textContent).toBe('first');
  expect(firstBus.listenerCount('stateUpdated')).toBe(1);
  act(() => { data.state = { label: 'updated' }; firstBus.emit('stateUpdated'); });
  expect(mounted.container.textContent).toBe('updated');
  data.eventBus = laterBus;
  mounted.unmount();
  expect(firstBus.listenerCount('stateUpdated')).toBe(0);
  expect(laterBus.listenerCount('stateUpdated')).toBe(0);
});
