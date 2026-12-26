import React from 'react';
import { render, cleanup, screen } from '@testing-library/react';
import { DynamicComponent, ErrorBoundary, createInjector, createEnhancer } from 'go-react';
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test('a failed successor registration must not orphan the previous accepted legacy controller owner', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let active = null;
  const calls = [];
  const failure = new Error('reject second registration');
  const caught = [];
  const controller = {
    setComponent(component) {
      calls.push(component?.props.id ?? null);
      if (component?.props.id === 'rejected') throw failure;
      active = component;
    }
  };
  const tree = showFirst => <>
    {showFirst && <DynamicComponent key="first" id="accepted" controller={controller} render={() => <span>accepted</span>} />}
    <ErrorBoundary key="boundary" fallback={<span>rejected</span>} onCatch={event => caught.push(event.detail.error)}>
      <DynamicComponent id="rejected" controller={controller} render={() => <span>second</span>} />
    </ErrorBoundary>
  </>;
  const view = render(tree(true));
  expect(caught).toEqual([failure]);
  expect(screen.getByText('accepted')).toBeTruthy();
  expect(active.props.id).toBe('accepted');
  view.rerender(tree(false));
  expect(screen.queryByText('accepted')).toBeNull();
  expect(active).toBeNull();
  expect(calls[calls.length - 1]).toBeNull();
});

test.each(['injector', 'enhancer'])('%s exposes the same wrapper identity it returns when refs are enabled', kind => {
  let context;
  const config = { forwardRef: true, setup: value => { context = value; } };
  const Child = React.forwardRef((props, ref) => <input ref={ref} />);
  const Wrapper = kind === 'injector' ? createInjector(config)(Child, []) : createEnhancer(config)(Child);
  render(<Wrapper />);
  expect(context.Wrapper).toBe(Wrapper);
});
