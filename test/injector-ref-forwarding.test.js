import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { createInjector } from 'go-react';

afterEach(cleanup);

describe.each([
  ['caller precedence', false],
  ['injection precedence', true],
  ['dictionary precedence', Object.freeze({ title: true })]
])('ref forwarding with %s', (_name, overrideUserProps) => {
  test.each([null, undefined])('preserves caller props when the mapper returns %p', (mapped) => {
    const source = Object.freeze({ title: 'source' });
    const caller = Object.freeze({ title: 'caller' });
    const Target = React.forwardRef((props, ref) => (
      <output {...props} ref={ref}>
        {props.title}
      </output>
    ));
    const Injected = createInjector({
      dataSource: source,
      overrideUserProps,
      forwardRef: true
    })(Target, ['title'], () => mapped);
    const ref = React.createRef();
    const { container, rerender, unmount } = render(<Injected {...caller} ref={ref} />);
    expect(ref.current).toBe(container.firstChild);
    expect(ref.current.title).toBe('caller');
    expect(ref.current.textContent).toBe('caller');

    rerender(<Injected title="updated" ref={ref} />);
    expect(ref.current).toBe(container.firstChild);
    expect(ref.current.title).toBe('updated');
    expect(ref.current.textContent).toBe('updated');
    expect(caller).toEqual({ title: 'caller' });
    expect(source).toEqual({ title: 'source' });

    unmount();
    expect(ref.current).toBeNull();
  });
});
