import { composeEventHandlers } from 'go-react';

test.each(['consumer', 'internal'])('%s handlers do not depend on a function-owned apply property', (slot) => {
  const calls = [];
  const receiver = { name: 'receiver' };
  const event = { defaultPrevented: false };
  function handler(...args) {
    calls.push({ receiver: this, args });
  }
  Object.defineProperty(handler, 'apply', {
    get() {
      throw new Error('function metadata must not be read');
    }
  });
  const composed = slot === 'consumer' ? composeEventHandlers(handler, null) : composeEventHandlers(null, handler);
  expect(composed.call(receiver, event, 'extra')).toBeUndefined();
  expect(calls).toEqual([{ receiver, args: [event, 'extra'] }]);
});

test('a shadowed apply property cannot replace either handler or cancellation order', () => {
  const calls = [];
  function consumer(event) {
    calls.push('consumer');
    event.defaultPrevented = true;
  }
  function internal() {
    calls.push('internal');
  }
  consumer.apply = internal.apply = () => {
    throw new Error('metadata callback');
  };
  composeEventHandlers(consumer, internal)({ defaultPrevented: false });
  expect(calls).toEqual(['consumer']);
  composeEventHandlers(consumer, internal, { checkDefaultPrevented: false })({ defaultPrevented: false });
  expect(calls).toEqual(['consumer', 'consumer', 'internal']);
});
