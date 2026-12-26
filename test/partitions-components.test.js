// Remaining component, event, subscription and DOM-forwarding partitions.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  Container, DynamicComponent, EventComponent, ErrorBoundary, FilteredChildren,
  COMPONENT_EVENT_TYPES, ERROR_BOUNDARY_EVENT_TYPES, createInjector, createEnhancer,
  isValidDomProp, pickValidDomProps, pickElementProps,
} from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });

describe('component event partitions', () => {
  test.each([false, 0, '', null])('explicit falsey context %p reaches listeners and callback unchanged', context => {
    const component = new EventComponent({ eventContext: context }); const values = [];
    component.context = 'fallback';
    component.on('event', (event, received) => values.push([event, received]));
    const event = component.notifyEvent('event', {}, (event, received) => values.push([event, received]));
    expect(values).toEqual([[event, context], [event, context]]);
  });

  test('listener registration, once and removal are chainable and duplicates remain distinct', () => {
    const component = new EventComponent({}); let calls = 0; const listener = () => { calls++; };
    expect(component.on('event', listener)).toBe(component);
    expect(component.on('event', listener)).toBe(component);
    expect(component.off('event', listener)).toBe(component);
    expect(component.once('event', listener)).toBe(component);
    component.notifyEvent('event'); expect(calls).toBe(2);
    component.notifyEvent('event'); expect(calls).toBe(3);
  });

  test('once is removed before a listener recursively emits the same event', () => {
    const component = new EventComponent({}); let once = 0; let regular = 0;
    component.once('event', () => { once++; component.notifyEvent('event'); });
    component.on('event', () => { regular++; });
    component.notifyEvent('event'); expect(once).toBe(1); expect(regular).toBe(2);
  });

  test('listener changes during emission apply to the next notification', () => {
    const component = new EventComponent({}); const calls = [];
    const second = () => calls.push('second'); const third = () => calls.push('third');
    component.once('event', () => { calls.push('first'); component.off('event', second); component.on('event', third); });
    component.on('event', second);
    component.notifyEvent('event'); expect(calls).toEqual(['first', 'second']);
    component.notifyEvent('event'); expect(calls).toEqual(['first', 'second', 'third']);
  });

  test('prototype-named and empty custom event names are usable without mutating constants', () => {
    const component = new EventComponent({}); const calls = [];
    const before = JSON.stringify(COMPONENT_EVENT_TYPES); const errorsBefore = JSON.stringify(ERROR_BOUNDARY_EVENT_TYPES);
    for (const type of ['', '__proto__', 'constructor']) {
      component.on(type, event => calls.push(event.type)); component.notifyEvent(type);
    }
    expect(calls).toEqual(['', '__proto__', 'constructor']);
    expect(JSON.stringify(COMPONENT_EVENT_TYPES)).toBe(before); expect(JSON.stringify(ERROR_BOUNDARY_EVENT_TYPES)).toBe(errorsBefore);
  });

  test('notifyEvent keeps detail object identity and does not mutate caller options', () => {
    const component = new EventComponent({}); const detail = Object.freeze({ value: 1 });
    const options = Object.freeze({ detail, cancelable: true, bubbles: true, composed: true });
    const event = component.notifyEvent('custom', options);
    expect(event.detail).toBe(detail); expect(event.cancelable).toBe(true); expect(event.bubbles).toBe(true); expect(event.composed).toBe(true);
    expect(options).toEqual({ detail, cancelable: true, bubbles: true, composed: true });
  });

  test('update notifications retain real snapshots and the lifecycle parameter identity', () => {
    const updates = []; const ref = React.createRef(); let lifecyclePrevious;
    class View extends EventComponent {
      getSnapshotBeforeUpdate(previous) { return { oldText: this.node.textContent, previous }; }
      componentDidUpdate(previous, previousState, snapshot) {
        lifecyclePrevious = previous;
        super.componentDidUpdate(previous, previousState, snapshot);
      }
      render() { return <span ref={node => { this.node = node; }}>{this.props.label}</span>; }
    }
    const handler = event => updates.push(event.detail);
    const view = render(<View ref={ref} label="first" onUpdate={handler} />);
    const previous = ref.current.props;
    view.rerender(<View ref={ref} label="second" onUpdate={handler} />);
    expect(updates).toHaveLength(1); expect(updates[0].prevProps).toBe(lifecyclePrevious); expect(lifecyclePrevious).toEqual(previous);
    expect(updates[0].props).toBe(ref.current.props); expect(updates[0].target).toBe(ref.current);
    expect(updates[0].snapshot).toEqual({ oldText: 'first', previous });
  });

  test.each(['on', 'off', 'once'])('%s rejects a non-function listener', method => {
    const component = new EventComponent({}); expect(() => component[method]('event', null)).toThrow(expect.objectContaining({ name: 'TypeError' }));
  });
});

describe('Container and filtered-child integration', () => {
  test('rootProps ref targets the host while the Container ref targets the class instance', () => {
    const host = React.createRef(); const component = React.createRef();
    const view = render(<Container as="section" ref={component} rootProps={{ ref: host }}><span>child</span></Container>);
    expect(component.current).toBeInstanceOf(Container); expect(host.current.tagName).toBe('SECTION');
    expect(component.current.getChildAt(0).type).toBe('span');
    view.unmount(); expect(host.current).toBeNull(); expect(component.current).toBeNull();
  });

  test('a new functional root-prop result is used on rerender and direct defined props still win', () => {
    let calls = 0;
    const view = render(<Container rootProps={() => { calls++; return { title: 'base', 'data-count': calls }; }} title="caller">body</Container>);
    expect(screen.getByText('body').title).toBe('caller');
    view.rerender(<Container rootProps={() => { calls++; return { title: 'new', 'data-count': calls }; }} title={undefined}>body</Container>);
    expect(screen.getByText('body').title).toBe('new'); expect(screen.getByText('body').dataset.count).toBe('2');
  });

  test('a throwing rootProps factory propagates to an enclosing error boundary', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); const error = new Error('root props'); let caught;
    render(<ErrorBoundary fallback="failed root" onCatch={event => { caught = event.detail.error; }}>
      <Container rootProps={() => { throw error; }} />
    </ErrorBoundary>);
    expect(screen.getByText('failed root')).toBeTruthy(); expect(caught).toBe(error);
  });

  test('general -> type -> prop filtering short-circuits before forbidden callbacks', () => {
    const entries = [false, <i key="i" />, <span key="skip" title="skip" />, <span key="keep" title="keep" />]; const calls = [];
    const result = FilteredChildren({ children: entries,
      filter: (child, index) => { calls.push(['general', index]); return index !== 2; },
      filterByType: 'span', filterByProps: (props, index) => { calls.push(['props', index]); return props.title === 'keep'; },
    });
    expect(calls).toEqual([['general', 0], ['general', 1], ['general', 2], ['general', 3], ['props', 3]]);
    expect(result).toEqual([null, null, null, entries[3]]); expect(result[3]).toBe(entries[3]);
  });

  test('a callback exception never gets silently interpreted as a rejected child', () => {
    const error = new Error('predicate'); const child = <span />;
    expect(() => FilteredChildren({ children: [child], filter: () => { throw error; } })).toThrow(error);
    expect(() => FilteredChildren({ children: [child], filterByProps: () => { throw error; } })).toThrow(error);
  });

  test('all eight visibility masks preserve retained field identities across repeated transitions', () => {
    const viewFor = mask => <FilteredChildren filter={(child, index) => Boolean(mask & (1 << index))}>
      <input key="a" aria-label="a" defaultValue="a" /><input key="b" aria-label="b" defaultValue="b" /><input key="c" aria-label="c" defaultValue="c" />
    </FilteredChildren>;
    const view = render(viewFor(7)); let previous = new Map();
    for (const mask of [7, 3, 1, 0, 2, 6, 4, 5, 7]) {
      view.rerender(viewFor(mask)); const next = new Map();
      ['a', 'b', 'c'].forEach((label, index) => {
        if (!(mask & (1 << index))) { expect(screen.queryByLabelText(label)).toBeNull(); return; }
        const node = screen.getByLabelText(label);
        if (previous.has(label)) { expect(node).toBe(previous.get(label)); expect(node.value).toBe(`edit:${label}`); }
        else expect(node.value).toBe(label);
        fireEvent.change(node, { target: { value: `edit:${label}` } }); next.set(label, node);
      });
      previous = next;
    }
  });

  test('enhancement and filtering together cannot remount a retained edited input', () => {
    const Source = React.createContext({});
    const View = createEnhancer({ context: Source })(({ children, showFirst }) =>
      <FilteredChildren filter={(_, index) => showFirst || index !== 0}>{children}</FilteredChildren>, 'current');
    const renderView = (source, showFirst) => <Source.Provider value={source}><View showFirst={showFirst}>
      <input key="first" aria-label="first" defaultValue="first" /><input key="second" aria-label="second" defaultValue="second" />
    </View></Source.Provider>;
    const view = render(renderView({}, true)); const second = screen.getByLabelText('second');
    fireEvent.change(second, { target: { value: 'user edit' } });
    view.rerender(renderView({ current: { forcedChildProps: { title: 'enhanced', key: 'must-not-rekey' } } }, false));
    expect(screen.getByLabelText('second')).toBe(second); expect(second.value).toBe('user edit'); expect(second.title).toBe('enhanced');
    view.rerender(renderView({}, true)); expect(screen.getByLabelText('second')).toBe(second); expect(second.value).toBe('user edit');
  });
});

describe('controller ownership transitions', () => {
  test('unmounting the latest legacy owner does not restore an older live registration', () => {
    const registrations = []; const controller = { setComponent: value => { registrations.push(value); } };
    const first = render(<DynamicComponent controller={controller} render={() => <span>first</span>} />);
    const second = render(<DynamicComponent controller={controller} render={() => <span>second</span>} />);
    expect(registrations).toHaveLength(2); second.unmount(); expect(registrations[2]).toBeNull();
    first.unmount(); expect(registrations).toHaveLength(3);
  });

  test('replacement registration failure releases the old controller and still notifies unmount', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); const events = []; const error = new Error('registration'); let caught;
    const old = { setComponent() { events.push('old attach'); return () => events.push('old release'); } };
    const replacement = { setComponent() { events.push('new attach'); throw error; } };
    const wrap = controller => <ErrorBoundary fallback="controller failed" onCatch={event => { caught = event.detail.error; }}>
      <DynamicComponent controller={controller} onUnmount={() => events.push('unmount')} render={() => <span>body</span>} />
    </ErrorBoundary>;
    const view = render(wrap(old)); view.rerender(wrap(replacement));
    expect(screen.getByText('controller failed')).toBeTruthy(); expect(caught).toBe(error);
    expect(events).toEqual(['old attach', 'old release', 'new attach', 'unmount']);
  });

  test('controller methods retain their receiver and initial state is copied only once', () => {
    const source = Object.freeze({ count: 1 }); const receiver = []; let component;
    const controller = { setComponent(value) { receiver.push(this); component = value; } };
    const view = render(<DynamicComponent controller={controller} initialState={source} render={state => <span>{state.count}</span>} />);
    expect(component.state).not.toBe(source); act(() => component.setState({ count: 2 }));
    view.rerender(<DynamicComponent controller={controller} initialState={{ count: 999 }} render={state => <span>{state.count}</span>} />);
    expect(screen.getByText('2')).toBeTruthy(); expect(source.count).toBe(1); expect(receiver).toEqual([controller]);
    view.unmount(); expect(receiver).toEqual([controller, controller]); expect(component).toBeNull();
  });
});

describe.each(['injector', 'enhancer'])('%s subscription lifecycle partitions', kind => {
  test('A -> B -> A subscriptions pair exact setup snapshots and keep ordinary rerenders inert', () => {
    const Context = React.createContext(null); const a = { name: 'A' }; const b = { name: 'B' }; const events = [];
    let active = 0;
    const setup = context => { active++; events.push(['setup', context]); return () => { active--; events.push(['dispose', context]); }; };
    const onCleanup = context => events.push(['cleanup', context]);
    const View = kind === 'injector'
      ? createInjector({ dataSource: Context, setup, cleanup: onCleanup })(() => null, { as: 'source' })
      : createEnhancer({ context: Context, setup, cleanup: onCleanup })(() => null);
    const wrap = (source, label) => <Context.Provider value={source}><View label={label} /></Context.Provider>;
    const view = render(wrap(a, 'first')); expect(active).toBe(1);
    view.rerender(wrap(a, 'second')); expect(events).toHaveLength(1);
    view.rerender(wrap(b, 'third')); expect(active).toBe(1);
    view.rerender(wrap(a, 'fourth')); expect(active).toBe(1); view.unmount(); expect(active).toBe(0);
    expect(events.map(([name]) => name)).toEqual(['setup', 'dispose', 'cleanup', 'setup', 'dispose', 'cleanup', 'setup', 'dispose', 'cleanup']);
    for (let i = 0; i < events.length; i += 3) {
      expect(events[i + 1][1]).toBe(events[i][1]); expect(events[i + 2][1]).toBe(events[i][1]);
    }
    expect(events[0][1].props.label).toBe('first'); expect(events[3][1].props.label).toBe('third');
  });

  test('forceUpdate observes a mutable source without reinstalling its subscription', () => {
    const source = { value: 'old' }; let context; let setups = 0; let disposals = 0;
    const setup = value => { context = value; setups++; return () => { disposals++; }; };
    const View = kind === 'injector'
      ? createInjector({ dataSource: source, setup })(({ value }) => <span>{value}</span>, ['value'])
      : createEnhancer({ context: source, setup, formatProps: (_, ctx) => ({ value: ctx.context.value }) })(({ value }) => <span>{value}</span>);
    const view = render(<View />); const forceUpdate = context.forceUpdate; source.value = 'new'; act(() => forceUpdate());
    expect(screen.getByText('new')).toBeTruthy(); expect(context.forceUpdate).toBe(forceUpdate); expect(setups).toBe(1);
    view.unmount(); expect(disposals).toBe(1);
  });
});

describe('DOM forwarding partitions', () => {
  test('rejected getters are never read, accepted own getters run once with the original receiver', () => {
    let reads = 0; const props = {
      get id() { reads++; return this === props ? 'correct' : 'wrong'; },
      get applicationState() { throw new Error('should be excluded by name first'); },
    };
    expect(pickValidDomProps(props, 'div')).toEqual({ id: 'correct' }); expect(reads).toBe(1);
  });

  test('supported attribute values are passed through without security or value coercion', () => {
    const payload = {}; const props = Object.freeze({ 'data-payload': payload, title: null, hidden: false, tabIndex: 0 });
    const output = pickValidDomProps(props, 'div');
    expect(output['data-payload']).toBe(payload); expect(output.title).toBeNull(); expect(output.hidden).toBe(false); expect(output.tabIndex).toBe(0);
    expect(output).not.toBe(props);
  });

  test('custom component and Fragment policies do not evaluate application getters', () => {
    const props = { get applicationState() { throw new Error('do not inspect'); } };
    const Component = () => null;
    expect(pickElementProps(props, Component)).toBe(props); expect(pickElementProps(props, React.Fragment)).toEqual({});
  });

  test('symbol properties and inherited names are never copied by the string-name allowlist', () => {
    const marker = Symbol('data-extra'); const props = Object.assign(Object.create({ id: 'inherited' }), { title: 'own', [marker]: 'ignored' });
    const output = pickValidDomProps(props, 'div'); expect(Reflect.ownKeys(output)).toEqual(['title']);
  });

  test('the event-name allowlist is deliberately broader than React native event support', () => {
    expect(isValidDomProp('onApplicationCustomEvent', 'div')).toBe(true);
    expect(pickValidDomProps({ onApplicationCustomEvent: 'not-validated' }, 'div')).toEqual({ onApplicationCustomEvent: 'not-validated' });
    expect(isValidDomProp('onapplicationcustomevent', 'div')).toBe(false);
  });
});
