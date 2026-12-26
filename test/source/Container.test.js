import React from 'react';
import { render, screen } from '@testing-library/react';
import Container from '../../src/Container';
import '@testing-library/jest-dom';

describe('Container', () => {
  const Item = ({ label }) => <div data-testid="item">{label}</div>;
  const Other = ({ label }) => <span data-testid="other">{label}</span>;

  test('renders as default <div> with children', () => {
    render(
      <Container>
        <Item label="A" />
      </Container>
    );
    expect(screen.getByTestId('item')).toHaveTextContent('A');
    expect(screen.getByTestId('item').tagName).toBe('DIV');
  });

  test('renders as custom tag (section)', () => {
    render(
      <Container as="section">
        <Item label="B" />
      </Container>
    );
    const el = screen.getByTestId('item').closest('section');
    expect(el).toBeInTheDocument();
  });

  test('renders as Fragment with no wrapper', () => {
    const { container } = render(
      <Container as={React.Fragment}>
        <Item label="A" />
        <Item label="B" />
      </Container>
    );
    expect(container.children).toHaveLength(2);
  });

  test('applies rootProps merged with id, className, and style', () => {
    const { container } = render(
      <Container
        as="div"
        id="my-container"
        className="my-class"
        style={{ color: 'red' }}
        rootProps={{ className: 'root-class', title: 'container' }}
      >
        <Item label="X" />
      </Container>
    );

    const root = container.firstChild;
    expect(root).toHaveAttribute('id', 'my-container');
    expect(root).toHaveAttribute('class', 'my-class');
    expect(root).toHaveAttribute('title', 'container');
    expect(root).toHaveStyle({ color: 'red' });
  });

  test('getChildAt returns child by index', () => {
    let instance;
    render(
      <Container ref={(ref) => (instance = ref)}>
        <Item label="One" />
        <Item label="Two" />
      </Container>
    );

    const child = instance.getChildAt(1);
    expect(child.props.label).toBe('Two');
  });

  test('getChildByKey returns child with specified key', () => {
    let instance;
    render(
      <Container ref={(ref) => (instance = ref)}>
        <Item key="a" label="Alpha" />
        <Item key="b" label="Beta" />
      </Container>
    );

    const child = instance.getChildByKey('b');
    expect(child.props.label).toBe('Beta');
  });

  test('getChildById returns child with matching id prop', () => {
    let instance;
    render(
      <Container ref={(ref) => (instance = ref)}>
        <Item id="item-1" label="X" />
        <Item id="item-2" label="Y" />
      </Container>
    );

    const child = instance.getChildById('item-2');
    expect(child.props.label).toBe('Y');
  });

  test('getChildrenByType returns all children of matching type', () => {
    let instance;
    render(
      <Container ref={(ref) => (instance = ref)}>
        <Item label="1" />
        <Other label="2" />
        <Item label="3" />
      </Container>
    );

    const items = instance.getChildrenByType(Item);
    expect(items).toHaveLength(2);
    expect(items[0].props.label).toBe('1');
    expect(items[1].props.label).toBe('3');
  });

  test('getChildren returns all children as array', () => {
    let instance;
    render(
      <Container ref={(ref) => (instance = ref)}>
        <Item label="A" />
        <Item label="B" />
      </Container>
    );

    const children = instance.getChildren();
    expect(children).toHaveLength(2);
    expect(children[0].props.label).toBe('A');
  });
});
