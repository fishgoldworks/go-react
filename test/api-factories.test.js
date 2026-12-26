// New factory and injector contracts, including legacy-call compatibility.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createFactory, createInjector, createProvide, createEnhancer, withPersistence } from 'go-react';
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

describe('createFactory element types', () => {
  test.each(['host', 'function', 'class', 'memo', 'forwardRef', 'fragment'])('renders a %s variant', kind => {
    class ClassView extends React.Component { render() { return <span>{this.props.children}</span>; } }
    const types = {
      host: 'span', function: ({ children }) => <span>{children}</span>, class: ClassView,
      memo: React.memo(({ children }) => <span>{children}</span>),
      forwardRef: React.forwardRef(({ children }, ref) => <span ref={ref}>{children}</span>),
      fragment: React.Fragment,
    };
    const Factory = createFactory({ default: types[kind] });
    render(<Factory>content</Factory>); expect(screen.getByText('content')).toBeTruthy();
  });
  test('a lazy type participates in the callers Suspense boundary', async () => {
    const Lazy = React.lazy(async () => ({ default: () => <span>lazy result</span> }));
    const Factory = createFactory({ lazy: Lazy });
    await act(async () => render(<React.Suspense fallback="loading"><Factory variant="lazy" /></React.Suspense>));
    expect(screen.getByText('lazy result')).toBeTruthy();
  });
  test.each(['empty', 'default', 'throw'])('explicit unknown-variant policy %s', policy => {
    const Factory = createFactory({ default: 'span' }, { unknownVariant: policy });
    if (policy === 'throw') {
      expect(() => Factory({ variant: 'missing' })).toThrow(/missing/);
    } else {
      const view = render(<Factory variant="missing">fallback</Factory>);
      expect(view.container.textContent).toBe(policy === 'default' ? 'fallback' : '');
    }
  });
  test('invalid default fallback renders nothing and inherited entries stay unavailable', () => {
    const Factory = createFactory(Object.create({ default: 'span', inherited: 'b' }), { unknownVariant: 'default' });
    expect(Factory({ variant: 'inherited' })).toBeUndefined();
  });
  test('own prototype-named variants and null-prototype registries are supported', () => {
    const registry = Object.create(null); registry.__proto__ = 'span';
    const Factory = createFactory(registry);
    render(<Factory variant="__proto__">safe registry</Factory>); expect(screen.getByText('safe registry')).toBeTruthy();
  });
  test('strict policy rejects an element instance rather than treating it as a type', () => {
    const Factory = createFactory({ broken: <span /> }, { unknownVariant: 'throw' });
    expect(() => Factory({ variant: 'broken' })).toThrow(/broken/);
  });
  test('unknown/default policy keeps mapper semantics and removes selectors', () => {
    let observed;
    const Factory = createFactory({ default: 'span' }, {
      unknownVariant: 'default',
      mapProps: (props, context) => { observed = [props.variant, context]; return { children: 'mapped' }; },
    });
    render(<Factory variant="typo" />);
    expect(screen.getByText('mapped')).toBeTruthy();
    expect(observed).toEqual(['typo', { variantProp: 'variant', defaultVariant: 'default' }]);
  });
  test('forwardRef targets the selected host and is not overwritten by mapper output', () => {
    const ref = React.createRef(); const ignored = React.createRef();
    const Factory = createFactory({ default: 'input' }, { forwardRef: true, mapProps: () => ({ ref: ignored, 'aria-label': 'field' }) });
    const view = render(<Factory ref={ref} />);
    expect(ref.current).toBe(screen.getByRole('textbox')); expect(ignored.current).toBeNull();
    view.unmount(); expect(ref.current).toBeNull();
  });
  test('same selected type retains state across caller prop updates', () => {
    const Factory = createFactory({ default: React.memo(() => {
      const [count, setCount] = React.useState(0); return <button onClick={() => setCount(count + 1)}>{count}</button>;
    }) });
    const view = render(<Factory title="a" />); fireEvent.click(screen.getByRole('button'));
    view.rerender(<Factory title="b" />); expect(screen.getByRole('button').textContent).toBe('1');
  });
  test.each([
    [null, {}], [[], {}], [{}, { unknownVariant: 'typo' }], [{}, { mapProps: false }],
    [{}, { forwardRef: 'yes' }],
  ])('rejects invalid factory configuration %p, %p', (registry, config) => {
    expect(() => createFactory(registry, config)).toThrow(TypeError);
  });
});

describe('createInjector object overload', () => {
  const Text = ({ text }) => <span>{text}</span>;
  test('select and map are explicit while caller props retain priority', () => {
    const inject = createInjector({ dataSource: { name: 'Ada' } });
    const View = inject(Text, { select: ['name'], map: ({ name }) => ({ text: name }) });
    const view = render(<View />); expect(screen.getByText('Ada')).toBeTruthy();
    view.rerender(<View text="caller" />); expect(screen.getByText('caller')).toBeTruthy();
  });
  test('as wraps the whole source without selecting a same-named field', () => {
    const source = { services: 'not this', text: 'full source' }; let observed;
    const inject = createInjector({ dataSource: source });
    const View = inject(({ services }) => { observed = services; return <span>{services.text}</span>; }, { as: 'services' });
    render(<View />); expect(observed).toBe(source); expect(screen.getByText('full source')).toBeTruthy();
  });
  test('an as mapper receives the original source and global map still wins', () => {
    const source = { name: 'Ada' }; let received;
    const inject = createInjector({ dataSource: source, map: value => { received = value; return { text: 'global' }; } });
    const View = inject(Text, { as: 'account', map: () => { throw new Error('must not run'); } });
    render(<View />); expect(received).toBe(source); expect(screen.getByText('global')).toBeTruthy();
  });
  test('wrapper override policy is separate from metadata and does not mutate config', () => {
    let context; const metadata = { role: 'test' };
    const config = Object.freeze({ select: Object.freeze(['text']), overrideUserProps: true, metadata });
    const inject = createInjector({ dataSource: { text: 'injected' }, setup: value => { context = value; } });
    const Forced = inject(Text, config); const Default = inject(Text, { select: ['text'] });
    render(<><Forced text="caller" /><Default text="caller" /></>);
    expect(screen.getByText('injected')).toBeTruthy(); expect(screen.getByText('caller')).toBeTruthy();
    // The second setup is for Default; explicitly verify metadata through a separate mount.
    cleanup(); render(<Forced />); expect(context.options).toBe(metadata);
  });
  test('wrapper overrides can disable global forcing and forwarding', () => {
    const inject = createInjector({ dataSource: { text: 'injected' }, overrideUserProps: true, forwardRef: true });
    const View = inject(Text, { select: ['text'], overrideUserProps: false, forwardRef: false });
    render(<View text="caller" />); expect(screen.getByText('caller')).toBeTruthy();
    expect(typeof View).toBe('function');
  });
  test('null-prototype object configuration, metadata and special selected keys remain data', () => {
    const source = Object.create(null); source.__proto__ = 'safe';
    let observed;
    const inject = createInjector({ dataSource: source });
    const config = Object.assign(Object.create(null), { select: ['__proto__'], map: v => { observed = v; return { text: v.__proto__ }; } });
    const View = inject(Text, config); render(<View />);
    expect(Object.getPrototypeOf(observed)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(observed, '__proto__')).toBe(true);
    expect(screen.getByText('safe')).toBeTruthy();
  });
  test('an empty object selects nothing; nullish mapper output injects nothing', () => {
    const inject = createInjector({ dataSource: { text: 'unused' } });
    const View = inject(Text, {}); const Nothing = inject(Text, { select: ['text'], map: () => null });
    render(<><View text="one" /><Nothing text="two" /></>);
    expect(screen.getByText('one')).toBeTruthy(); expect(screen.getByText('two')).toBeTruthy();
  });
  test('per-wrapper forwarding passes a ref to the selected component', () => {
    const inject = createInjector({ dataSource: {} });
    const View = inject('input', { forwardRef: true }); const ref = React.createRef();
    render(<View ref={ref} />); expect(ref.current).toBe(screen.getByRole('textbox'));
  });
  test.each([
    { select: ['text'], as: 'source' }, { select: 'text' }, { select: [1] }, { as: null },
    { map: false }, { forwardRef: 1 }, { unknown: true }, { overrideUserProps: 'yes' },
  ])('rejects ambiguous or invalid object configuration %p', config => {
    expect(() => createInjector()(Text, config)).toThrow(TypeError);
  });
  test('does not mix object configuration with positional mapper or metadata', () => {
    const inject = createInjector();
    expect(() => inject(Text, { as: 'source' }, () => ({}))).toThrow(TypeError);
    expect(() => inject(Text, {}, undefined, {})).toThrow(TypeError);
  });
  test('legacy positional mapper and metadata remain supported', () => {
    const metadata = { raw: true }; let observed;
    const View = createInjector({ dataSource: { text: 'legacy' } })(Text, ['text'], (v, ctx) => { observed = ctx.options; return v; }, metadata);
    render(<View />); expect(observed).toBe(metadata); expect(screen.getByText('legacy')).toBeTruthy();
  });
});

test('HOCs expose useful display names for named, host and anonymous components', () => {
  function CustomerPanel() { return null; }
  const inject = createInjector(); const enhance = createEnhancer();
  expect(inject(CustomerPanel).displayName).toBe('Injected(CustomerPanel)');
  expect(enhance(CustomerPanel).displayName).toBe('Enhanced(CustomerPanel)');
  expect(withPersistence(CustomerPanel, { storageKey: 'customer' }).displayName).toBe('Persisted(CustomerPanel)');
  expect(inject('input', { forwardRef: true }).displayName).toBe('Injected(input)');
  expect(createFactory({}).displayName).toBe('Factory');
});

describe.each([['createProvide', createProvide], ['createInjector', createInjector]])('%s injection forms', (_name, create) => {
  function Label({ label, other }) {
    return <span>{label}:{other}</span>;
  }

  test.each(['positional', 'object'])('%s selections are copied before rendering', form => {
    const inject = create({ dataSource: { label: 'initial', other: 'other' } });
    const keys = ['label'];
    const View = inject(Label, form === 'positional' ? keys : { select: keys });
    keys[0] = 'other';
    render(<View />);
    expect(screen.getByText('initial:')).toBeTruthy();
  });

  test.each([['mixed', ['valid', 1]], ['hole', Array(1)], ['null', [null]]])(
    'rejects %s selection entries in both forms before resolving them', (_type, selection) => {
      const get = jest.fn();
      const inject = create({ get });
      expect(() => inject(Label, selection)).toThrow(TypeError);
      expect(() => inject(Label, { select: selection })).toThrow(TypeError);
      expect(get).not.toHaveBeenCalled();
    }
  );

  test('rejects invalid positional arguments and preserves optional mapper and metadata', () => {
    const inject = create({ dataSource: { label: 'ok' } });
    expect(() => inject(Label, 42)).toThrow(TypeError);
    expect(() => inject(Label, ['label'], 'map')).toThrow(TypeError);
    const View = inject(Label, ['label'], null, { role: 'preview' });
    render(<View />);
    expect(screen.getByText('ok:')).toBeTruthy();
  });

  test.each([{ overrideUserProps: 'false' }, { overrideUserProps: null }, { overrideUserProps: [] },
    { overrideUserProps: 1 }, { forwardRef: 'false' }, { forwardRef: null }
  ])('rejects unsupported options %p at both levels', options => {
    expect(() => create(options)).toThrow(TypeError);
    expect(() => create()(Label, options)).toThrow(TypeError);
  });

  test.each(['get', 'map', 'setup', 'cleanup'])('rejects invalid factory %s before rendering', option => {
    expect(() => create({ [option]: false })).toThrow(TypeError);
  });

  test('wrapper policies replace factory policies and keep own truthy flags', () => {
    const policy = Object.assign(Object.create({ label: true }), { other: 'force' });
    const inject = create({ dataSource: { label: 'A', other: 'B' }, overrideUserProps: { label: 1, other: 0 } });
    const select = ['label', 'other'];
    const Base = inject(Label, select);
    const Local = inject(Label, { select, overrideUserProps: policy });
    const Caller = inject(Label, { select, overrideUserProps: false });
    const props = { label: 'x', other: 'y' };
    render(<><Base {...props} /><Local {...props} /><Caller {...props} /></>);
    expect(screen.getByText('A:y')).toBeTruthy();
    expect(screen.getByText('x:B')).toBeTruthy();
    expect(screen.getByText('x:y')).toBeTruthy();
  });
});

test.each([null, false, []])('injector rejects invalid factory configuration %p', config => {
  expect(() => createInjector(config)).toThrow(/createInjector/);
});
