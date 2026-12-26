import { jsx } from 'react/jsx-runtime';
// Option boundaries, render identity, prop precedence and HOC interaction.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createFactory, createInjector, createEnhancer, createDecorator, ErrorBoundary } from 'go-react';

afterEach(() => { cleanup(); jest.restoreAllMocks(); });
const captureThrown = run => { try { run(); return { threw: false }; } catch (error) { return { threw: true, error }; } };

function Counter() {
  const [value, setValue] = React.useState(0);
  return <button onClick={() => setValue(previous => previous + 1)}>{value}</button>;
}

describe('factory option and identity partitions', () => {
  test('aliases of the same component preserve state when only the selector changes', () => {
    const Factory = createFactory({ one: Counter, two: Counter });
    const view = render(<Factory variant="one" />); fireEvent.click(screen.getByRole('button'));
    const node = screen.getByRole('button'); view.rerender(<Factory variant="two" />);
    expect(screen.getByRole('button')).toBe(node); expect(node.textContent).toBe('1');
  });

  test('changing component type resets only the selected subtree', () => {
    function Alternate() { return <Counter />; }
    const Factory = createFactory({ one: Counter, two: Alternate });
    const view = render(<Factory variant="one" />); fireEvent.click(screen.getByRole('button'));
    view.rerender(<Factory variant="two" />); expect(screen.getByRole('button').textContent).toBe('0');
  });

  test('empty unknown variant unmounts and returning to the same variant creates fresh state', () => {
    const Factory = createFactory({ one: Counter });
    const view = render(<Factory variant="one" />); fireEvent.click(screen.getByRole('button'));
    view.rerender(<Factory variant="absent" />); expect(screen.queryByRole('button')).toBeNull();
    view.rerender(<Factory variant="one" />); expect(screen.getByRole('button').textContent).toBe('0');
  });

  test('default fallback keeps state when the chosen component type remains the same', () => {
    const Factory = createFactory({ default: Counter }, { unknownVariant: 'default' });
    const view = render(<Factory />); fireEvent.click(screen.getByRole('button'));
    view.rerender(<Factory variant="typo" />); expect(screen.getByRole('button').textContent).toBe('1');
  });

  test.each(['', '0', '__proto__', 'constructor', 'toString'])('an explicit own selector %p is not replaced by the default', variant => {
    const registry = Object.freeze({ default: 'b', [variant]: 'span' });
    const Factory = createFactory(registry, { unknownVariant: 'throw' });
    render(<Factory variant={variant}>selected</Factory>);
    expect(screen.getByText('selected').tagName).toBe('SPAN');
  });

  test('undefined selector uses default but explicit null follows the unknown-variant policy', () => {
    const Factory = createFactory({ default: 'span' }, { unknownVariant: 'throw' });
    const view = render(<Factory variant={undefined}>default</Factory>);
    expect(screen.getByText('default')).toBeTruthy(); view.unmount();
    expect(() => Factory({ variant: null })).toThrow(RangeError);
  });

  test('mapProps is not evaluated for empty or rejected unknown selections', () => {
    let calls = 0; const mapProps = () => { calls++; return {}; };
    expect(createFactory({}, { mapProps })({ variant: 'unknown' })).toBeUndefined();
    expect(() => createFactory({}, { mapProps, unknownVariant: 'throw' })({ variant: 'unknown' })).toThrow(RangeError);
    expect(calls).toBe(0);
  });

  test.each([undefined, null])('a mapper returning %p deliberately supplies no component props', output => {
    let observed;
    const Factory = createFactory({ default: props => { observed = props; return null; } }, { mapProps: () => output });
    render(<Factory caller="discarded" />);
    expect(observed).toEqual({});
  });

  test('mapProps null preserves a custom selector and keeps input objects frozen', () => {
    let observed; const nested = Object.freeze({ stable: true });
    const Factory = createFactory(Object.freeze({ compact: props => { observed = props; return null; } }), {
      variantProp: 'size', defaultVariant: 'compact', mapProps: null,
    });
    render(<Factory model={nested} />);
    expect(observed.size).toBe('compact'); expect(observed.model).toBe(nested);
  });

  test.each([undefined, null, false, 'mapper failure'])('mapper thrown value %p is not converted into unknown-variant output', error => {
    const Factory = createFactory({ default: 'span' }, { mapProps: () => { throw error; } });
    expect(captureThrown(() => Factory({}))).toEqual({ threw: true, error });
  });

  test('a lazy initializer is not executed while constructing or naming wrappers', async () => {
    let initialized = 0; let resolve;
    const promise = new Promise(done => { resolve = done; });
    const Lazy = React.lazy(() => { initialized++; return promise; });
    const Factory = createFactory({ lazy: Lazy }, { defaultVariant: 'lazy' });
    const Wrapped = createEnhancer()(createInjector()(Factory));
    expect(initialized).toBe(0);
    render(<React.Suspense fallback="pending"><Wrapped /></React.Suspense>);
    expect(initialized).toBe(1); expect(screen.getByText('pending')).toBeTruthy();
    await act(async () => resolve({ default: () => <span>resolved</span> }));
    expect(screen.getByText('resolved')).toBeTruthy(); expect(initialized).toBe(1);
  });

  test('a rejected lazy component reaches the caller boundary rather than the unknown-variant policy', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    let reject; const promise = new Promise((_, fail) => { reject = fail; });
    const error = new Error('module unavailable'); let caught;
    const Factory = createFactory({ lazy: React.lazy(() => promise) }, { defaultVariant: 'lazy', unknownVariant: 'default' });
    render(<ErrorBoundary fallback="module failed" onCatch={event => { caught = event.detail.error; }}>
      <React.Suspense fallback="loading"><Factory /></React.Suspense>
    </ErrorBoundary>);
    await act(async () => reject(error));
    expect(screen.getByText('module failed')).toBeTruthy(); expect(caught).toBe(error);
  });

  test.each(['strict', 'suspense', 'profiler'])('supported built-in %s is rendered through React', type => {
    const renders = []; const types = { strict: React.StrictMode, suspense: React.Suspense, profiler: React.Profiler };
    const Factory = createFactory({ default: types[type] });
    render(<Factory id="profile" onRender={(...args) => renders.push(args)} fallback="waiting"><span>body</span></Factory>);
    expect(screen.getByText('body')).toBeTruthy();
    if (type === 'profiler') expect(renders[0].slice(0, 2)).toEqual(['profile', 'mount']);
  });

  test('forwardRef passes an imperative handle through memo, injector and enhancer layers', () => {
    const Input = React.memo(React.forwardRef(function NamedInput(props, ref) {
      const node = React.useRef(null);
      React.useImperativeHandle(ref, () => ({ focus: () => node.current.focus() }), []);
      return <input {...props} ref={node} />;
    }));
    const Factory = createFactory({ default: Input }, { forwardRef: true });
    const Injected = createInjector({ dataSource: { title: 'injected' } })(Factory, { select: ['title'], forwardRef: true });
    const Enhanced = createEnhancer({ forwardRef: true })(Injected, undefined, { defaultProps: { 'aria-label': 'composed' } });
    const handle = React.createRef(); const view = render(<Enhanced ref={handle} />);
    const node = screen.getByRole('textbox'); act(() => handle.current.focus());
    expect(document.activeElement).toBe(node); expect(node.title).toBe('injected');
    fireEvent.change(node, { target: { value: 'edit' } }); view.rerender(<Enhanced ref={handle} title="caller" />);
    expect(screen.getByRole('textbox')).toBe(node); expect(node.value).toBe('edit'); expect(node.title).toBe('caller');
    view.unmount(); expect(handle.current).toBeNull();
  });
});

describe('injector object-overload partitions', () => {
  test('selected key arrays are captured rather than mutated by their owner later', () => {
    const select = ['first']; let observed;
    const View = createInjector({ dataSource: { first: 1, second: 2 } })(props => { observed = props; return null; }, { select });
    select[0] = 'second'; select.push('second'); render(<View />);
    expect(observed).toEqual({ first: 1 });
  });

  test('omitted selection and empty selection supply distinct mapper inputs', () => {
    const seen = [];
    const inject = createInjector({ dataSource: { unused: true } });
    const None = inject(() => null, { map: value => { seen.push(value); return null; } });
    const Empty = inject(() => null, { select: [], map: value => { seen.push(value); return null; } });
    render(<><None /><Empty /></>); expect(seen).toEqual([undefined, {}]);
  });

  test.each(['', '__proto__', 'constructor'])('as destination %p carries the source with native JSX property semantics', as => {
    const source = Object.freeze({ item: 1 }); let observed;
    const View = createInjector({ dataSource: source })(props => { observed = props; return null; }, { as });
    render(<View />);
    let native;
    render(jsx(props => { native = props; return null; }, { [as]: source }));
    expect(Object.prototype.hasOwnProperty.call(observed, as)).toBe(Object.prototype.hasOwnProperty.call(native, as));
    expect(observed[as]).toBe(source);
    expect(Object.getPrototypeOf(observed)).toBe(Object.getPrototypeOf(native));
  });

  test('per-key wrapper policy uses mapped names and ignores inherited override flags', () => {
    let observed;
    const policy = Object.assign(Object.create({ label: true }), { caption: true });
    const View = createInjector({ dataSource: { name: 'injected' } })(props => { observed = props; return null; }, {
      select: ['name'], map: ({ name }) => ({ label: name, caption: name }), overrideUserProps: policy,
    });
    render(<View label="caller label" caption="caller caption" />);
    expect(observed).toEqual({ label: 'caller label', caption: 'injected' });
  });

  test.each([false, true, { value: false }, { value: true }])('override policy %p preserves the full defined-value precedence matrix', policy => {
    const values = [undefined, null, false, 0, '', NaN, 'defined'];
    for (const injected of values) for (const caller of values) {
      let observed;
      const View = createInjector({ dataSource: { value: injected } })(props => { observed = props.value; return null; }, { select: ['value'], overrideUserProps: policy });
      const view = render(<View value={caller} />);
      const force = typeof policy === 'object' ? policy.value : policy;
      const expected = force ? (injected === undefined ? caller : injected) : (caller === undefined ? injected : caller);
      expect(Object.is(observed, expected)).toBe(true); view.unmount();
    }
  });

  test('mapper errors reach a boundary before any subscription setup is committed', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); let setups = 0; let observed;
    const error = new Error('map');
    const View = createInjector({ setup: () => { setups++; } })(() => null, { map: () => { throw error; } });
    render(<ErrorBoundary fallback="failed" onCatch={event => { observed = event.detail.error; }}><View /></ErrorBoundary>);
    expect(observed).toBe(error); expect(setups).toBe(0);
  });

  test('own configuration getters are read once at wrapper creation', () => {
    let reads = 0; let observed;
    const config = { get select() { reads++; return ['name']; } };
    const View = createInjector({ dataSource: { name: 'Ada' } })(props => { observed = props; return null; }, config);
    const view = render(<View />); view.rerender(<View />);
    expect(reads).toBe(1); expect(observed.name).toBe('Ada');
  });

  test.each([
    { label: 'all-hole', select: new Array(1) },
    { label: 'interior-hole', select: ['valid', , 'last'] },
  ])('a $label select array is rejected before mounting', ({ select }) => {
    expect(() => createInjector()(() => null, { select })).toThrow(TypeError);
  });

  test.each([{ select: undefined }, { as: undefined }, { overrideUserProps: null }, { select: [], as: undefined }])(
    'invalid explicit object configuration %p is not silently defaulted', options => {
      expect(() => createInjector()(() => null, options)).toThrow(TypeError);
    },
  );
});

describe('enhancer formatting boundaries', () => {
  test('disabling all formatters is a true pass-through, including children and ref', () => {
    const inputRef = React.createRef(); let observed;
    const View = createEnhancer({ formatProps: null, formatChildren: null, formatOutput: null, forwardRef: true })(
      React.forwardRef((props, ref) => { observed = props; return <input ref={ref} aria-label={props.label} />; }),
    );
    const child = <span />; const view = render(<View label="pass" ref={inputRef}>{child}</View>);
    expect(observed.children).toBe(child); expect(observed.label).toBe('pass'); expect(inputRef.current).toBe(screen.getByRole('textbox'));
    view.unmount(); expect(inputRef.current).toBeNull();
  });

  test('formatChildren sees original children even when formatProps supplied replacement children', () => {
    const original = <b>original</b>; const replacement = <i>replacement</i>; let observed;
    const View = createEnhancer({
      formatProps: props => ({ ...props, children: replacement }),
      formatChildren: children => { observed = children; return children; },
    })(({ children }) => <section>{children}</section>);
    render(<View>{original}</View>);
    expect(observed).toBe(original); expect(screen.getByText('original')).toBeTruthy(); expect(screen.queryByText('replacement')).toBeNull();
  });

  test('formatChildren null lets formatProps own children completely', () => {
    const View = createEnhancer({ formatChildren: null, formatProps: () => ({ children: <i>replacement</i> }) })(({ children }) => <section>{children}</section>);
    render(<View><b>original</b></View>); expect(screen.getByText('replacement')).toBeTruthy(); expect(screen.queryByText('original')).toBeNull();
  });

  test.each([undefined, null, false, 0])('a lookup result of %p is cached once per render, not treated as unresolved', enhancement => {
    let calls = 0; const seen = [];
    const View = createEnhancer({
      lookup: () => { calls++; return enhancement; },
      formatProps: (props, ctx) => { seen.push(ctx.enhancement, ctx.enhancement); return props; },
      formatChildren: (children, ctx) => { seen.push(ctx.enhancement); return children; },
      formatOutput: (element, ctx) => { seen.push(ctx.enhancement); return element; },
    })(() => null, 'key');
    const view = render(<View />); expect(calls).toBe(1); expect(seen).toEqual([enhancement, enhancement, enhancement, enhancement]);
    view.rerender(<View />); expect(calls).toBe(2);
  });

  test('fully custom formatting may never request lazy enhancement lookup', () => {
    const View = createEnhancer({ lookup: () => { throw new Error('unused lookup'); }, formatProps: null, formatChildren: null, formatOutput: null })('span', 'unused');
    render(<View>passthrough</View>); expect(screen.getByText('passthrough')).toBeTruthy();
  });

  test('each child-prop source receives original child props and the owning render context', () => {
    const contexts = [];
    const compute = (name, value) => (props, context) => { contexts.push([name, props, context]); return { title: value }; };
    const enhancement = { defaultChildProps: compute('registry default', 'registry'), forcedChildProps: compute('registry forced', 'forced') };
    const source = Object.freeze({ key: enhancement });
    const child = <input key="raw" title="caller" defaultValue="typed" />;
    const View = createEnhancer({ context: source })(({ children }) => <section>{children}</section>, 'key', {
      defaultChildProps: compute('wrapper default', 'default'), forcedChildProps: compute('wrapper forced', 'final'),
    });
    render(<View>{child}</View>);
    expect(contexts.map(([name]) => name)).toEqual(['wrapper default', 'registry default', 'registry forced', 'wrapper forced']);
    for (const [, props, context] of contexts) { expect(props).toBe(child.props); expect(context.context).toBe(source); expect(context.key).toBe('key'); }
    expect(screen.getByRole('textbox').title).toBe('final'); expect(child.props.title).toBe('caller');
  });

  test('function enhancements execute before optional output decoration without changing prop ownership', () => {
    const calls = [];
    const View = createEnhancer()(({ title }) => <span>{title}</span>, (Component, props, context) => {
      calls.push(['enhancement', context.props.title]); return <Component {...props} />;
    }, { forcedProps: { title: 'forced' }, decorate: (element, context) => { calls.push(['decorate', context.props.title]); return <section>{element}</section>; } });
    render(<View title="caller" />);
    expect(calls).toEqual([['enhancement', 'caller'], ['decorate', 'caller']]); expect(screen.getByText('forced').parentElement.tagName).toBe('SECTION');
  });

  test('default-format props precedence honors every stack level, without deep merging or mutation', () => {
    const defaults = Object.freeze({ value: 'wrapper default', style: Object.freeze({ color: 'red' }) });
    const layer = Object.freeze({ defaultProps: { value: 'registry default' }, forcedProps: { value: 'registry forced' } });
    let observed;
    const View = createEnhancer({ context: { layer } })(props => { observed = props; return null; }, 'layer', {
      defaultProps: defaults, forcedProps: { value: 'wrapper forced' },
    });
    const callerStyle = Object.freeze({ margin: 1 }); render(<View value="caller" style={callerStyle} />);
    expect(observed.value).toBe('wrapper forced'); expect(observed.style).toBe(callerStyle); expect(defaults.value).toBe('wrapper default');
  });
});

describe('decorator parameter and identity partitions', () => {
  test('replacing parameter objects keeps the same layer and child state', () => {
    const Frame = ({ children, title }) => <section title={title}>{children}</section>;
    const Decorator = createDecorator({ frame: Frame });
    const view = render(<Decorator frame={{ title: 'first' }}><Counter /></Decorator>);
    const button = screen.getByRole('button'); fireEvent.click(button);
    view.rerender(<Decorator frame={{ title: 'second' }}><Counter /></Decorator>);
    expect(screen.getByRole('button')).toBe(button); expect(button.textContent).toBe('1'); expect(button.parentElement.title).toBe('second');
  });

  test('captured mappings cannot be silently replaced by later registry mutation', () => {
    const mappings = { frame: 'section' }; const Decorator = createDecorator(mappings);
    mappings.frame = 'aside'; render(<Decorator frame>captured</Decorator>);
    expect(screen.getByText('captured').tagName).toBe('SECTION');
  });

  test('same-function legacy aliases each see their own params and the latest outer props', () => {
    const seen = []; const layer = ({ tag, children }, context) => { seen.push([tag, context.props.label]); return <section>{children}</section>; };
    const Decorator = createDecorator({ a: layer, b: layer }, { mode: 'legacy' });
    const view = render(<Decorator a={{ tag: 'A' }} b={{ tag: 'B' }} label="first">content</Decorator>);
    expect(seen).toEqual([['B', 'first'], ['A', 'first']]); seen.length = 0;
    view.rerender(<Decorator a={{ tag: 'A' }} b={{ tag: 'B' }} label="second">content</Decorator>);
    expect(seen).toEqual([['B', 'second'], ['A', 'second']]);
  });

  test('decorator parameter children cannot replace the actual supplied children', () => {
    const Decorator = createDecorator({ frame: 'section' });
    render(<Decorator frame={{ children: 'injected child' }}>actual child</Decorator>);
    expect(screen.getByText('actual child')).toBeTruthy(); expect(screen.queryByText('injected child')).toBeNull();
  });
});
