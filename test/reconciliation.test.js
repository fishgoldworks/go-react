import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  Container,
  ErrorBoundary,
  createFactory,
  createInjector,
  findElementByProp,
  findElementsByType,
  getElementPropValue,
  getElementPropValues,
  withPersistence
} from 'go-react'; // Run the same contract against source and dist.

describe('standalone compatibility contracts', () => {
  test('reads React element refs without invoking a deprecated ref getter', () => {
    const Component = () => null;
    const firstRef = React.createRef();
    const secondRef = React.createRef();
    const first = React.createElement(Component, { ref: firstRef });
    const second = React.createElement(Component, { ref: secondRef });
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(getElementPropValue(first, 'ref')).toBe(firstRef);
    expect(getElementPropValues([first, second], 'ref')).toEqual([firstRef, secondRef]);
    expect(findElementByProp([null, first, second], 'ref', secondRef)).toBe(second);
    expect(consoleError).not.toHaveBeenCalled();

    consoleError.mockRestore();
  });

  test('findElementsByType ignores null entries', () => {
    const Component = () => null;
    const element = React.createElement(Component);

    expect(findElementsByType([null, element], Component)).toEqual([element]);
  });

  test('exports ErrorBoundary with the shared event-context callback contract', () => {
    const context = { requestId: 'request-1' };
    const onCatch = jest.fn();
    const error = new Error('render failed');
    const errorInfo = { componentStack: '\n  at Child' };
    const boundary = new ErrorBoundary({ children: null, eventContext: context, onCatch });

    boundary.componentDidCatch(error, errorInfo);

    expect(onCatch).toHaveBeenCalledTimes(1);
    const [event, callbackContext] = onCatch.mock.calls[0];
    expect(callbackContext).toBe(context);
    expect(event.type).toBe('catch');
    expect(event.detail).toEqual({ target: boundary, error, errorInfo });
  });

  test('factory accepts null-prototype props', () => {
    const props = Object.create(null);
    props.variant = 'default';
    props.label = 'safe';
    const Factory = createFactory({ default: ({ label }) => <span>{label}</span> });

    render(React.createElement(Factory, props));

    expect(screen.getByText('safe')).toBeInTheDocument();
  });

  test('injector works without global map or per-component mapper', () => {
    const inject = createInjector({ dataSource: { answer: 42 } });
    const View = ({ answer }) => <span>{answer}</span>;
    const Injected = inject(View, ['answer']);

    render(<Injected />);

    expect(screen.getByText('42')).toBeInTheDocument();
  });

  test('Container resolves functional rootProps and filters non-DOM props', () => {
    render(
      <Container
        id="container"
        privateValue="not-forwarded"
        rootProps={() => ({ title: 'resolved', 'data-source': 'function' })}
      />
    );

    const container = screen.getByTitle('resolved');
    expect(container).toHaveAttribute('id', 'container');
    expect(container).toHaveAttribute('data-source', 'function');
    expect(container).not.toHaveAttribute('privateValue');
  });

  test('withPersistence forwards the logger prop to its wrapped component', async () => {
    const logger = { warn: jest.fn() };
    const View = ({ logger: receivedLogger }) => <span>{receivedLogger === logger ? 'same logger' : 'different'}</span>;
    const Persisted = withPersistence(View, { storageKey: 'draft', load: async () => ({}) });

    render(<Persisted logger={logger} />);

    await waitFor(() => expect(screen.getByText('same logger')).toBeInTheDocument());
  });
});
