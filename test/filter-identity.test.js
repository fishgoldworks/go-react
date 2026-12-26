// Verify observable identity/state, not only the text remaining after a filter.
import React, { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { FilteredChildren } from 'go-react';

afterEach(cleanup);

function Field({ id }) {
  const [count, setCount] = useState(0);
  return <label data-testid={`field-${id}`}>
    <input data-testid={id} defaultValue={id} />
    <button onClick={() => setCount(value => value + 1)} data-testid={`count-${id}`}>{count}</button>
  </label>;
}
function IgnoredField(props) { return <Field {...props} />; }
const filters = {
  general: { filter: child => child.props.visible },
  props: { filterByProps: props => props.visible },
  dictionary: { filterByProps: { visible: true } },
  type: { filterByType: Field }
};
function fields(visible, mode, active = true) {
  const [First, Second, Third] = visible.map(value => mode === 'type' && !value ? IgnoredField : Field);
  return <FilteredChildren {...(active ? filters[mode] : {})}>
    <First id="first" visible={visible[0]} />
    <Second id="second" visible={visible[1]} />
    <Third id="third" visible={visible[2]} />
  </FilteredChildren>;
}
function edit(view, id) {
  const node = view.getByTestId(id);
  fireEvent.change(node, { target: { value: `edited ${id}` } });
  fireEvent.click(view.getByTestId(`count-${id}`));
  return node;
}
function expectRetained(view, id, node) {
  expect(view.getByTestId(id)).toBe(node);
  expect(node.value).toBe(`edited ${id}`);
  expect(view.getByTestId(`count-${id}`).textContent).toBe('1');
}

describe('FilteredChildren preserves surviving positions', () => {
  test.each(Object.keys(filters).flatMap(mode => [0, 1, 2].map(index => [mode, index])))
  ('%s filter can remove position %i without moving another field state', (mode, removed) => {
    const ids = ['first', 'second', 'third'];
    const view = render(fields([true, true, true], mode));
    const nodes = ids.map(id => edit(view, id));
    const visible = ids.map((_, index) => index !== removed);
    view.rerender(fields(visible, mode));
    expect(view.queryByTestId(ids[removed])).toBeNull();
    ids.forEach((id, index) => { if (index !== removed) expectRetained(view, id, nodes[index]); });
  });

  test.each(Object.keys(filters))('%s filter activation and deactivation preserve survivors', mode => {
    const view = render(fields([false, true, true], mode, false));
    const second = edit(view, 'second');
    const third = edit(view, 'third');
    view.rerender(fields([false, true, true], mode, true));
    expectRetained(view, 'second', second);
    expectRetained(view, 'third', third);
    view.rerender(fields([false, true, true], mode, false));
    expectRetained(view, 'second', second);
    expectRetained(view, 'third', third);
  });

  test('removing and restoring a child resets only that child', () => {
    const view = render(fields([true, true, true], 'dictionary'));
    const first = edit(view, 'first');
    const second = edit(view, 'second');
    const third = edit(view, 'third');
    view.rerender(fields([true, false, true], 'dictionary'));
    view.rerender(fields([true, true, true], 'dictionary'));
    expect(view.getByTestId('second')).not.toBe(second);
    expect(view.getByTestId('second').value).toBe('second');
    expect(view.getByTestId('count-second').textContent).toBe('0');
    expectRetained(view, 'first', first);
    expectRetained(view, 'third', third);
  });

  test('turning off every filter preserves a scalar child', () => {
    const tree = active => <FilteredChildren {...(active ? { filter: () => true } : {})}><Field id="scalar" /></FilteredChildren>;
    const view = render(tree(false));
    const node = edit(view, 'scalar');
    view.rerender(tree(true));
    expectRetained(view, 'scalar', node);
    view.rerender(tree(false));
    expectRetained(view, 'scalar', node);
  });

  test('nested groups retain their structural level when filtering is enabled', () => {
    const group = [<Field key="one" id="one" />, <Field key="two" id="two" />];
    const seen = [];
    const tree = active => <FilteredChildren filter={active ? (child, index) => { seen.push([child, index]); return true; } : undefined}>{[[group]]}</FilteredChildren>;
    const view = render(tree(false));
    const node = edit(view, 'two');
    view.rerender(tree(true));
    expectRetained(view, 'two', node);
    expect(seen).toHaveLength(1);
    expect(seen[0][0][0]).toBe(group);
    expect(seen[0][1]).toBe(0);
    view.rerender(tree(false));
    expectRetained(view, 'two', node);
  });

  test('a filtered-out earlier group cannot take the identity of a surviving group', () => {
    const tree = active => <FilteredChildren filter={active ? (_, index) => index !== 0 : undefined}>
      {[<Field key="inside" id="first-group" />]}
      {[<Field key="inside" id="second-group" />]}
    </FilteredChildren>;
    const view = render(tree(false));
    edit(view, 'first-group');
    const node = edit(view, 'second-group');
    view.rerender(tree(true));
    expectRetained(view, 'second-group', node);
  });

  test('sparse arrays keep callback indices and retained element identity', () => {
    const children = [];
    children[2] = <Field key="two" id="two" />;
    children[6] = <Field key="six" id="six" />;
    const visited = [];
    const view = render(<FilteredChildren>{children}</FilteredChildren>);
    const node = edit(view, 'six');
    view.rerender(<FilteredChildren filter={(_, index) => { visited.push(index); return index > 2; }}>{children}</FilteredChildren>);
    expect(visited).toEqual([2, 6]);
    expectRetained(view, 'six', node);
  });

  test('mixed primitives, nulls and sparse positions do not compact a survivor', () => {
    const tree = active => <FilteredChildren filter={active ? (_, index) => index === 5 : undefined}>
      {false}{null}{undefined}{'caption'}<Field id="removed" /><Field id="survivor" />
    </FilteredChildren>;
    const view = render(tree(false));
    edit(view, 'removed');
    const node = edit(view, 'survivor');
    view.rerender(tree(true));
    expectRetained(view, 'survivor', node);
  });

  test('explicit keys still preserve identity through caller-driven reordering', () => {
    const tree = ids => <FilteredChildren filter={() => true}>{ids.map(id => <Field key={id} id={id} />)}</FilteredChildren>;
    const view = render(tree(['one', 'two', 'three']));
    const node = edit(view, 'two');
    view.rerender(tree(['three', 'two']));
    expectRetained(view, 'two', node);
    view.rerender(tree(['two', 'three', 'one']));
    expectRetained(view, 'two', node);
  });

  test('a kept keyed Fragment is not flattened or rekeyed', () => {
    const tree = active => <FilteredChildren filter={active ? (_, index) => index > 0 : undefined}>
      <React.Fragment key="a"><Field id="a" /></React.Fragment>
      <React.Fragment key="b"><Field id="b" /></React.Fragment>
    </FilteredChildren>;
    const view = render(tree(false));
    const node = edit(view, 'b');
    view.rerender(tree(true));
    expectRetained(view, 'b', node);
  });
});

// Preserve empty/scalar contracts as well as arrays with stateful survivors.
test.each([null, undefined])('a nullish scalar %p is not offered to a filter', children => {
  const predicate = jest.fn(() => true);
  const view = render(<FilteredChildren filter={predicate}>{children}</FilteredChildren>);
  expect(view.container.textContent).toBe('');
  expect(predicate).not.toHaveBeenCalled();
});

test('a rejected scalar child renders nothing, without an artificial list wrapper', () => {
  const view = render(<FilteredChildren filter={() => false}><Field id="scalar" /></FilteredChildren>);
  expect(view.queryByTestId('scalar')).toBeNull();
});
