import 'react';
import { cleanup, render } from '@testing-library/react';
import { Container, createEnhancer } from 'go-react';

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

function expectRenderFailure(element, failure) {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let actual;
  try {
    render(element);
  } catch (error) {
    actual = error;
  }
  expect(actual).toBe(failure);
}

describe('callback value contracts', () => {
  test('Container evaluates root props once without a receiver or arguments and preserves returned values', () => {
    const calls = [];
    const nested = Object.freeze({ value: 'nested' });
    const action = () => {
      throw new Error('A function-valued prop must remain data.');
    };
    const rootProps = Object.freeze({
      title: 'default',
      nested,
      action,
      zero: 0,
      disabled: false,
      empty: '',
      missing: null
    });
    const rootPropsFactory = function () {
      calls.push({ receiver: this, arguments: [...arguments] });
      return rootProps;
    };
    function Target() {
      return null;
    }
    const output = new Container({
      as: Target,
      rootProps: rootPropsFactory,
      title: 'caller',
      children: 'child'
    }).render();
    expect(calls).toEqual([{ receiver: undefined, arguments: [] }]);
    expect(output.type).toBe(Target);
    expect(output.props).toEqual({ ...rootProps, title: 'caller', children: 'child' });
    expect(output.props.nested).toBe(nested);
    expect(output.props.action).toBe(action);
    expect(rootProps.title).toBe('default');
  });

  test('Container accepts a fixed props object without evaluating its function-valued fields', () => {
    const action = () => {
      throw new Error('A function-valued prop must remain data.');
    };
    const rootProps = Object.freeze({ action, title: 'fixed' });
    function Target() {
      return null;
    }
    const output = new Container({ as: Target, rootProps }).render();
    expect(output.props.action).toBe(action);
    expect(output.props.title).toBe('fixed');
  });

  test('enhancer callbacks receive original props and one context in stage order without a receiver', () => {
    const calls = [];
    const nested = Object.freeze({ stable: true });
    const action = () => {
      throw new Error('A function-valued prop must remain data.');
    };
    const source = (name) =>
      function (props, context) {
        calls.push({ name, props, context, receiver: this, argumentCount: arguments.length });
        return Object.freeze({ title: name, nested, action });
      };
    const enhancement = {
      defaultProps: source('registry default'),
      forcedProps: source('registry forced'),
      defaultChildProps: source('registry child default'),
      forcedChildProps: source('registry child forced')
    };
    const registry = Object.freeze({ entry: enhancement });
    let observed;
    function Target(props) {
      observed = props;
      return props.children;
    }
    const Enhanced = createEnhancer({ context: registry })(Target, 'entry', {
      defaultProps: source('wrapper default'),
      forcedProps: source('wrapper forced'),
      defaultChildProps: source('wrapper child default'),
      forcedChildProps: source('wrapper child forced')
    });
    function Child({ title, children }) {
      return <span title={title}>{children}</span>;
    }
    const child = <Child title="child">child</Child>;
    const element = <Enhanced title="caller">{child}</Enhanced>;
    render(element);
    expect(calls.map((call) => call.name)).toEqual([
      'wrapper default',
      'registry default',
      'registry forced',
      'wrapper forced',
      'wrapper child default',
      'registry child default',
      'registry child forced',
      'wrapper child forced'
    ]);
    for (const [index, call] of calls.entries()) {
      expect(call.receiver).toBeUndefined();
      expect(call.argumentCount).toBe(2);
      expect(call.props).toBe(index < 4 ? element.props : child.props);
      expect(call.context).toBe(calls[0].context);
      expect(call.context.context).toBe(registry);
      expect(call.context.props).toBe(element.props);
      expect(call.context.Component).toBe(Target);
      expect(call.context.Wrapper).toBe(Enhanced);
    }
    expect(observed.title).toBe('wrapper forced');
    expect(observed.nested).toBe(nested);
    expect(observed.action).toBe(action);
    expect(observed.children.props.title).toBe('wrapper child forced');
    expect(observed.children.props.nested).toBe(nested);
    expect(observed.children.props.action).toBe(action);
    expect(child.props.title).toBe('child');
  });

  test('Container propagates the exact root props callback error', () => {
    const failure = Object.freeze(new Error('root props failure'));
    const rootProps = () => {
      throw failure;
    };
    const component = new Container({ rootProps });
    let actual;
    try {
      component.render();
    } catch (error) {
      actual = error;
    }
    expect(actual).toBe(failure);
  });

  test.each(['defaultProps', 'forcedChildProps'])('enhancer propagates the exact %s callback error', (field) => {
    const failure = Object.freeze(new Error(field + ' failure'));
    const Enhanced = createEnhancer()(({ children }) => children, undefined, {
      [field]: () => {
        throw failure;
      }
    });
    expectRenderFailure(
      <Enhanced>
        <span>child</span>
      </Enhanced>,
      failure
    );
  });
});
