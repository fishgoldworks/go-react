import React, { createContext, StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as api from '../../src/index';

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

const defer = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};

function makeStore(answer) {
  const listeners = new Set();
  return {
    answer,
    listeners,
    setAnswer(value) { this.answer = value; listeners.forEach(fn => fn()); }
  };
}

describe('R1: decorator component boundaries', () => {
  test('toggling a hook-using decorator must not change the parent hook sequence', () => {
    function A({ children }) { useState('A'); return <section>{children}</section>; }
    function B({ children }) { useState('B'); return <article>{children}</article>; }
    const Decorator = api.createDecorator({ a: A, b: B });
    const { rerender } = render(<Decorator a b>child</Decorator>);
    expect(() => rerender(<Decorator a={false} b>child</Decorator>)).not.toThrow();
  });
});

describe('R2: decorator selection and per-use parameters', () => {
  test.each([false, undefined])('explicit order does not activate a disabled/absent decorator (%s)', flag => {
    const Decorator = api.createDecorator({ red: ({ children }) => <section data-testid="red">{children}</section> }, { order: ['red'] });
    render(<Decorator red={flag}>child</Decorator>);
    expect(screen.queryByTestId('red')).toBeNull();
  });
  test('two names mapped to the same function retain their own parameters', () => {
    const Layer = ({ label, children }) => <section data-label={label}>{children}</section>;
    const Decorator = api.createDecorator({ left: Layer, right: Layer });
    const { container } = render(<Decorator left={{ label: 'left' }} right={{ label: 'right' }}>child</Decorator>);
    expect([...container.querySelectorAll('[data-label]')].map(el => el.dataset.label)).toEqual(['right', 'left']);
  });
});

describe('R3: valid React child inputs', () => {
  test.each([null, false, 'text'])('prop filtering tolerates mixed children containing %s', otherChild => {
    expect(() => render(<api.FilteredChildren filterByProps={{ title: 'selected' }}>
      {otherChild}<span title="selected">kept</span>
    </api.FilteredChildren>)).not.toThrow();
    expect(screen.getByText('kept')).not.toBeNull();
  });
  test('Container indexes its only child', () => {
    const child = <span>only</span>;
    const container = new api.Container({ children: child });
    expect(container.getChildAt(0)).toBe(child);
  });
  test.each(['findElementByProp', 'findElementsByProps', 'findElementsByType'])('%s deep traversal includes nested child arrays', method => {
    const target = <span key="item" id="needle" />;
    const tree = <section>{[[target], <footer key="footer" />]}</section>;
    const result = method === 'findElementByProp' ? api[method](tree, 'id', 'needle', { deep: true })
      : method === 'findElementsByProps' ? api[method](tree, { id: 'needle' }, { deep: true })
      : api[method](tree, 'span', { deep: true });
    expect(result).toEqual(method === 'findElementByProp' ? target : [target]);
  });
  test('findElementByProp never returns a text node when matching undefined', () => {
    const target = <span />;
    expect(api.findElementByProp(['text', target], 'optional', undefined)).toBe(target);
  });
});

describe('R4: injector advertised mapping contract', () => {
  test('a string key with no mapper names the injected whole-source prop', () => {
    const data = { answer: 42 };
    let observed;
    const View = props => { observed = props; return null; };
    const Injected = api.createInjector({ dataSource: data })(View, 'data');
    render(<Injected />);
    expect(observed.data).toBe(data);
  });
  test('a plain data object can have an ordinary Provider property', () => {
    const data = { Provider: 'ordinary service field', answer: 42 };
    const Injected = api.createInjector({ dataSource: data })(({ answer }) => <span>{answer}</span>, ['answer']);
    const { container } = render(<Injected />);
    expect(container.textContent).toBe('42');
  });
  test('a falsy static data source is not converted to undefined', () => {
    let observed;
    const Injected = api.createInjector({ dataSource: 0 })(() => null, 'data', value => { observed = value; return {}; });
    render(<Injected />);
    expect(observed).toBe(0);
  });
});

describe('R5: reactive subscription lifecycle (robustness contract)', () => {
  test('injector subscribes to a replacement store supplied by React context', () => {
    const Context = createContext(null);
    const first = makeStore(1), second = makeStore(2);
    const Injected = api.createInjector({
      dataSource: Context,
      setup: ({ dataSource, forceUpdate }) => dataSource.listeners.add(forceUpdate),
      cleanup: ({ dataSource, forceUpdate }) => dataSource.listeners.delete(forceUpdate)
    })(({ answer }) => <span>{answer}</span>, ['answer']);
    const { container, rerender } = render(<Context.Provider value={first}><Injected /></Context.Provider>);
    rerender(<Context.Provider value={second}><Injected /></Context.Provider>);
    expect(container.textContent).toBe('2');
    act(() => second.setAnswer(3));
    expect(container.textContent).toBe('3');
  });
  test('enhancer subscribes to a replacement registry supplied by React context', () => {
    const Context = createContext(null);
    const first = makeStore(1), second = makeStore(2);
    const Enhanced = api.createEnhancer({
      context: Context,
      lookup: store => ({ forcedProps: { answer: store.answer } }),
      setup: ({ context, forceUpdate }) => context.listeners.add(forceUpdate),
      cleanup: ({ context, forceUpdate }) => context.listeners.delete(forceUpdate)
    })(({ answer }) => <span>{answer}</span>, 'value');
    const { container, rerender } = render(<Context.Provider value={first}><Enhanced /></Context.Provider>);
    rerender(<Context.Provider value={second}><Enhanced /></Context.Provider>);
    expect(container.textContent).toBe('2');
    act(() => second.setAnswer(3));
    expect(container.textContent).toBe('3');
  });
});

describe('R6: enhancer contract and reconciliation', () => {
  test('the documented function enhancement is actually applied', () => {
    const highlight = jest.fn((Component, props) => <Component {...props} title="highlighted" />);
    const registry = new Map([['highlight', highlight]]);
    const Enhanced = api.createEnhancer({ context: registry, lookup: (map, key) => map.get(key) })
      (props => <span {...props}>content</span>, 'highlight');
    render(<Enhanced />);
    expect(highlight).toHaveBeenCalled();
    expect(screen.getByText('content').getAttribute('title')).toBe('highlighted');
  });
  test('enabling child-prop enhancements does not remount an existing input', () => {
    const Context = createContext({});
    const Enhanced = api.createEnhancer({ context: Context })(({ children }) => children, 'field');
    const tree = value => <Context.Provider value={value}><Enhanced><input aria-label="field" defaultValue="initial" /></Enhanced></Context.Provider>;
    const { rerender } = render(tree({}));
    const originalInput = screen.getByRole('textbox');
    fireEvent.change(originalInput, { target: { value: 'user edit' } });
    rerender(tree({ field: { forcedChildProps: { title: 'enhanced' } } }));
    expect(screen.getByRole('textbox').value).toBe('user edit');
    expect(screen.getByRole('textbox')).toBe(originalInput);
  });
});

describe('R7: persistence completion ownership', () => {
  test('an obsolete StrictMode load must not overwrite the active load', async () => {
    const first = defer(), second = defer();
    const load = jest.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const Persisted = api.withPersistence(({ value }) => <span>{value}</span>, { storageKey: 'draft', load });
    const { container } = render(<StrictMode><Persisted /></StrictMode>);
    expect(load).toHaveBeenCalledTimes(2);
    await act(async () => second.resolve({ value: 'new data' }));
    expect(container.textContent).toBe('new data');
    await act(async () => first.resolve({ value: 'stale data' }));
    expect(container.textContent).toBe('new data');
  });

});

describe('R8: DOM prop forwarding', () => {
  test('Container preserves defaultChecked on an uncontrolled checkbox', () => {
    render(<api.Container as="input" type="checkbox" defaultChecked />);
    expect(screen.getByRole('checkbox').checked).toBe(true);
  });
  test.each([['viewBox', 'svg'], ['controls', 'video'], ['defaultChecked', 'input']])('recognises the valid %s prop on %s', (prop, tag) => {
    expect(api.isValidDomProp(prop, tag)).toBe(true);
  });
  test('Container does not send its own lifecycle props to the host DOM node', () => {
    const onMount = jest.fn();
    render(<api.Container onMount={onMount} onUnmount={() => {}} onUpdate={() => {}} />);
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe('R9: controller ownership', () => {
  const makeController = () => ({ current: null, setComponent(component) { this.current = component; } });
  test('unmount unregisters the DynamicComponent instance', () => {
    const controller = makeController();
    const { unmount } = render(<api.DynamicComponent controller={controller} />);
    expect(controller.current).not.toBeNull();
    unmount();
    expect(controller.current).toBeNull();
  });
  test('replacing the controller releases the previous controller', () => {
    const first = makeController(), second = makeController();
    const { rerender } = render(<api.DynamicComponent controller={first} />);
    const component = first.current;
    rerender(<api.DynamicComponent controller={second} />);
    expect(second.current).toBe(component);
    expect(first.current).toBeNull();
  });
});

describe('Positive controls: ErrorBoundary uses real React rendering', () => {
  test('catches a descendant render error and supplies event context', () => {
    const error = new Error('render failure');
    const eventContext = { requestId: 'test' };
    const onCatch = jest.fn();
    function Broken() { throw error; }
    render(<api.ErrorBoundary eventContext={eventContext} onCatch={onCatch} fallback={<span>recovered</span>}><Broken /></api.ErrorBoundary>);
    expect(screen.getByText('recovered')).not.toBeNull();
    expect(onCatch.mock.calls[0][0].detail.error).toBe(error);
    expect(onCatch.mock.calls[0][1]).toBe(eventContext);
  });
  test('catches synchronous throws from a descendant effect', () => {
    function Broken() { React.useEffect(() => { throw new Error('effect failure'); }, []); return null; }
    render(<api.ErrorBoundary fallback={<span>effect recovered</span>}><Broken /></api.ErrorBoundary>);
    expect(screen.getByText('effect recovered')).not.toBeNull();
  });
  test('reset retries a recovered descendant', () => {
    let broken = true;
    function Child() { if (broken) throw new Error('temporary'); return <span>healthy</span>; }
    render(<api.ErrorBoundary fallback={({ reset }) => <button onClick={reset}>Retry</button>}><Child /></api.ErrorBoundary>);
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('healthy')).not.toBeNull();
  });
  test('a real React context updates an injector without a manual store subscription', () => {
    const Context = createContext({ answer: 0 });
    const Injected = api.createInjector({ dataSource: Context })(({ answer }) => <span>{answer}</span>, ['answer']);
    const { container, rerender } = render(<Context.Provider value={{ answer: 1 }}><Injected /></Context.Provider>);
    rerender(<Context.Provider value={{ answer: 2 }}><Injected /></Context.Provider>);
    expect(container.textContent).toBe('2');
  });
});
