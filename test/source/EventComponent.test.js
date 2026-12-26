import React from 'react';
import { render, screen, cleanup, act } from '@testing-library/react';
import EventComponent, { COMPONENT_EVENT_TYPES } from '../../src/EventComponent';
import '@testing-library/jest-dom';

afterEach(cleanup);

// Minimal concrete implementation for testing
class TestComponent extends EventComponent {
  render() {
    return <div data-testid="test-comp">{this.props.children}</div>;
  }
}

describe('EventComponent', () => {
  test('calls onMount prop and emits mount event', () => {
    const onMount = jest.fn();
    const ref = React.createRef();

    render(
      <TestComponent ref={ref} onMount={onMount}>
        Mount Test
      </TestComponent>
    );

    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onMount.mock.calls[0][0].type).toBe(COMPONENT_EVENT_TYPES.MOUNT);
    expect(screen.getByTestId('test-comp')).toHaveTextContent('Mount Test');
  });

  test('calls onUnmount prop and emits unmount event', () => {
    const onUnmount = jest.fn();
    const ref = React.createRef();

    const { unmount } = render(
      <TestComponent ref={ref} onUnmount={onUnmount}>
        Unmount Test
      </TestComponent>
    );
    unmount();

    expect(onUnmount).toHaveBeenCalledTimes(1);
    expect(onUnmount.mock.calls[0][0].type).toBe(COMPONENT_EVENT_TYPES.UNMOUNT);
  });

  test('calls onUpdate prop and emits update event', () => {
    const onUpdate = jest.fn();
    const { rerender } = render(<TestComponent label="A" onUpdate={onUpdate} />);
    rerender(<TestComponent label="B" onUpdate={onUpdate} />);

    expect(onUpdate).toHaveBeenCalledTimes(1);
    const evt = onUpdate.mock.calls[0][0];
    expect(evt.type).toBe(COMPONENT_EVENT_TYPES.UPDATE);
    expect(evt.detail).toHaveProperty('props');
    expect(evt.detail).toHaveProperty('prevProps');
  });

  test('supports .on() custom event handlers', () => {
    const onUpdate = jest.fn();
    const ref = React.createRef();

    render(<TestComponent ref={ref} />);
    ref.current.on('update', onUpdate);

    // Trigger a custom "update" notify
    ref.current.notifyEvent('update', { detail: {} });
    expect(onUpdate).toHaveBeenCalled();
  });

  test('supports .off() to remove custom event handlers', () => {
    const handler = jest.fn();
    const ref = React.createRef();

    render(<TestComponent ref={ref} />);
    ref.current.on('custom', handler);
    ref.current.off('custom', handler);
    ref.current.notifyEvent('custom', {});
    expect(handler).not.toHaveBeenCalled();
  });

  test('supports .once() to call handler only once', () => {
    const handler = jest.fn();
    const ref = React.createRef();

    render(<TestComponent ref={ref} />);
    ref.current.once('custom', handler);
    ref.current.notifyEvent('custom', {});
    ref.current.notifyEvent('custom', {});
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('notifyEvent returns the CustomEvent when called with a string', () => {
    const ref = React.createRef();
    render(<TestComponent ref={ref} />);
    const evt = ref.current.notifyEvent('ping', { detail: { ok: true } });
    expect(evt).toBeInstanceOf(CustomEvent);
    expect(evt.type).toBe('ping');
    expect(evt.detail.ok).toBe(true);
  });

  test('passes eventContext prop as the context to handlers and callback', () => {
    const handler = jest.fn();
    const callback = jest.fn();
    const ref = React.createRef();
    const ctx = { user: 'alice' };

    render(<TestComponent ref={ref} eventContext={ctx} />);
    ref.current.on('hello', handler);

    const evt = ref.current.notifyEvent('hello', { detail: { x: 1 } }, callback);

    // bus handler
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][1]).toBe(ctx); // second arg is context
    expect(handler.mock.calls[0][0]).toBe(evt); // first arg is event

    // callback prop passed to notifyEvent
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(evt, ctx);
  });

  test('respects explicit null eventContext (no fallback to this.context)', () => {
    const handler = jest.fn();
    const callback = jest.fn();
    const ref = React.createRef();

    render(<TestComponent ref={ref} eventContext={null} />);
    ref.current.on('x', handler);

    const evt = ref.current.notifyEvent('x', { detail: {} }, callback);

    expect(handler.mock.calls[0][1]).toBeNull();
    expect(callback).toHaveBeenCalledWith(evt, null);
  });

  test('falls back to React context when eventContext prop is undefined', () => {
    const FlowCtx = React.createContext({ flow: 'fallback' });

    class WithContext extends TestComponent {
      static contextType = FlowCtx;
    }

    const handler = jest.fn();
    const callback = jest.fn();
    const ref = React.createRef();

    render(
      <FlowCtx.Provider value={{ flow: 'fallback' }}>
        <WithContext ref={ref} />
      </FlowCtx.Provider>
    );

    ref.current.on('c', handler);
    const evt = ref.current.notifyEvent('c', { detail: {} }, callback);

    expect(handler.mock.calls[0][1]).toEqual({ flow: 'fallback' });
    expect(callback).toHaveBeenCalledWith(evt, { flow: 'fallback' });
  });

  test('when passing an Event instance, uses its type and ignores eventOptions', () => {
    const ref = React.createRef();
    render(<TestComponent ref={ref} />);

    const native = new Event('native-type');
    const evt = ref.current.notifyEvent(native, { detail: { shouldBeIgnored: true } });

    expect(evt).toBe(native);
    expect(evt.type).toBe('native-type');
    // Native Event has no detail; options should be ignored
    expect('detail' in evt).toBe(false);
  });

  test('handlers receive (event, context)', () => {
    const ref = React.createRef();
    const handler = jest.fn();
    const ctx = { a: 1 };

    render(<TestComponent ref={ref} eventContext={ctx} />);
    ref.current.on('order', handler);

    const evt = ref.current.notifyEvent('order', { detail: { ok: true } });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toBe(evt);
    expect(handler.mock.calls[0][1]).toBe(ctx);
  });

  test('callback is invoked after event is notified', () => {
    const ref = React.createRef();
    const handler = jest.fn();
    const callback = jest.fn();
    const ctx = { z: 9 };

    render(<TestComponent ref={ref} eventContext={ctx} />);
    ref.current.on('after', handler);

    const evt = ref.current.notifyEvent('after', { detail: {} }, callback);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledTimes(1);

    // Both received same args
    expect(handler.mock.calls[0][0]).toBe(evt);
    expect(handler.mock.calls[0][1]).toBe(ctx);
    expect(callback).toHaveBeenCalledWith(evt, ctx);
  });
});
