// Public-contract edge cases found while integrating the full library.
import React from 'react';
import { jsx } from 'react/jsx-runtime';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Container, EventComponent, FilteredChildren, createFactory, createEnhancer,
  createInjector, isValidDomProp } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });

const record = entries => Object.assign(Object.create(null), entries);

function nativeJsxProps(config) {
  let received;
  render(jsx(props => { received = props; return null; }, config));
  return received;
}

function expectRendererPropHandling(received, value) {
  const native = nativeJsxProps({ ['__proto__']: value });
  expect(Object.hasOwn(received, '__proto__')).toBe(Object.hasOwn(native, '__proto__'));
  expect(received.__proto__).toBe(value);
  expect(Object.getPrototypeOf(received)).toBe(Object.getPrototypeOf(native));
  expect(received.unsafe).toBe(native.unsafe);
  expect(Object.prototype.unsafe).toBeUndefined();
}

test.each(['constructor', 'toString', '__proto__'])('unknown host tag %s does not crash DOM filtering', tag => {
  expect(isValidDomProp('unknownAttribute', tag)).toBe(false);
});
test.each(['constructor', 'toString', 'valueOf'])('factory does not execute inherited variant %s', variant => {
  const Factory = createFactory({ default: () => <span>default</span> });
  const { container } = render(<Factory variant={variant} />);
  expect(container).toBeEmptyDOMElement();
});
test('an explicitly registered prototype-named variant still renders', () => {
  const Factory = createFactory({ toString: () => <span>registered</span> });
  render(<Factory variant="toString" />);
  expect(screen.getByText('registered')).toBeInTheDocument();
});
test('FilteredChildren applies null-prototype prop filters', () => {
  render(<FilteredChildren filterByProps={record({ title: 'keep' })}>
    <span title="keep">yes</span><span title="drop">no</span>
  </FilteredChildren>);
  expect(screen.getByText('yes')).toBeInTheDocument();
  expect(screen.queryByText('no')).toBeNull();
});
test('injector honours individual flags in a null-prototype override policy', () => {
  const Injected = createInjector({
    dataSource: { title: 'forced', 'aria-label': 'source label' },
    overrideUserProps: record({ title: true })
  })(props => <span {...props}>content</span>, ['title', 'aria-label']);
  render(<Injected title="user title" aria-label="user label" />);
  expect(screen.getByText('content')).toHaveAttribute('title', 'forced');
  expect(screen.getByText('content')).toHaveAttribute('aria-label', 'user label');
});
test('injector selection keeps __proto__ as an own data property without changing its prototype', () => {
  const value = { unsafe: true };
  const source = record({ ['__proto__']: value });
  let selected;
  const Injected = createInjector({ dataSource: source })(() => null, ['__proto__'], values => { selected = values; return {}; });
  render(<Injected />);
  expect(Object.hasOwn(selected, '__proto__')).toBe(true);
  expect(selected.__proto__).toBe(value);
  expect(Object.getPrototypeOf(selected)).toBe(Object.prototype);
});
test.each([false, true, record({ ['__proto__']: true })])('injector retains native JSX handling at the element boundary for prototype-named props (%p)', overrideUserProps => {
  const value = { unsafe: true };
  let received;
  const Injected = createInjector({ dataSource: record({ ['__proto__']: value }), overrideUserProps })(
    props => { received = props; return null; }, ['__proto__']);
  render(<Injected />);
  expectRendererPropHandling(received, value);
});
test('enhancer retains native JSX handling of __proto__ at the element boundary', () => {
  let received;
  const value = { unsafe: true };
  const Enhanced = createEnhancer()(props => { received = props; return null; }, undefined,
    { forcedProps: record({ ['__proto__']: value }) });
  render(<Enhanced />);
  expectRendererPropHandling(received, value);
});
test('default enhancer registry lookup never executes an inherited entry', () => {
  const registry = Object.create({ unwanted: () => <span>unexpected</span> });
  const Enhanced = createEnhancer({ context: registry })(() => <span>original</span>, 'unwanted');
  render(<Enhanced />);
  expect(screen.getByText('original')).toBeInTheDocument();
  expect(screen.queryByText('unexpected')).toBeNull();
});
test('Container fragment root does not forward rootProps to a non-DOM target', () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<Container as={React.Fragment} rootProps={{ title: 'invalid' }}>content</Container>);
  expect(screen.getByText('content')).toBeInTheDocument();
  expect(error.mock.calls.length).toBe(0);
});
test('notifyEvent preserves Event objects from another browser realm', () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const event = new frame.contentWindow.CustomEvent('custom', { detail: 42 });
    const component = new EventComponent({});
    let received;
    component.on('custom', value => { received = value; });
    expect(component.notifyEvent(event) === event).toBe(true);
    expect(received === event).toBe(true);
  } finally { frame.remove(); }
});

test('nested prototype-named data stays intact behind an ordinary injection prop', () => {
  const source = record({ ['__proto__']: { unsafe: true } });
  let received;
  const Injected = createInjector({ dataSource: source })(props => { received = props; return null; }, { as: 'record' });
  render(<Injected />);
  expect(received.record).toBe(source);
  expect(Object.hasOwn(received.record, '__proto__')).toBe(true);
  expect(received.record.__proto__).toEqual({ unsafe: true });
  expect(Object.getPrototypeOf(received)).toBe(Object.prototype);
  expect(received.unsafe).toBeUndefined();
});
