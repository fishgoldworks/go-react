import React from 'react';
import { render, cleanup } from '@testing-library/react';
import { createDecorator } from 'go-react';

afterEach(cleanup);

test.each(['component', 'legacy'])(
  '%s mode treats non-object truthy values as flags rather than parameter records',
  (mode) => {
    const flags = [true, 1, 'enabled', Symbol('flag'), Object.assign(() => {}, { extra: 'metadata' })];
    for (const flag of flags) {
      const seen = [];
      const Decorator = createDecorator(
        {
          frame: (props) => {
            seen.push(props);
            return React.createElement('span', null, props.children);
          }
        },
        { mode }
      );
      const mounted = render(React.createElement(Decorator, { frame: flag }, 'Child'));
      expect(mounted.container.textContent).toBe('Child');
      expect(seen.length).toBeGreaterThan(0);
      for (const props of seen) expect(Object.keys(props)).toEqual(['children']);
      mounted.unmount();
    }
  }
);

test.each(['component', 'legacy'])('%s mode retains own object parameters and wrapper children', (mode) => {
  const seen = [],
    params = Object.assign(Object.create(null), { title: 'Frame', children: 'ignored' });
  const Decorator = createDecorator(
    {
      frame: (props) => {
        seen.push(props);
        return React.createElement('span', null, props.children);
      }
    },
    { mode }
  );
  const mounted = render(React.createElement(Decorator, { frame: params }, 'Child'));
  expect(mounted.container.textContent).toBe('Child');
  expect(seen[0]).toEqual({ title: 'Frame', children: 'Child' });
  expect(params.children).toBe('ignored');
});
