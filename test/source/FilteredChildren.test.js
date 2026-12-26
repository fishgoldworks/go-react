import React from 'react';
import { render, screen } from '@testing-library/react';
import FilteredChildren from '../../src/FilteredChildren';
import '@testing-library/jest-dom';

describe('FilteredChildren', () => {
  const Item = ({ label }) => <div data-testid="item">{label}</div>;
  const Other = ({ label }) => <span data-testid="other">{label}</span>;

  test('renders all children when no filters are provided', () => {
    render(
      <FilteredChildren>
        <Item label="A" />
        <Other label="B" />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
  });

  test('filters by custom predicate function', () => {
    render(
      <FilteredChildren filter={(child, index) => index === 0}>
        <Item label="A" />
        <Item label="B" />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
  });

  test('filters by component type', () => {
    render(
      <FilteredChildren filterByType={Item}>
        <Item label="A" />
        <Other label="B" />
        <Item label="C" />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('C')).toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
  });

  test('filters by element type string', () => {
    render(
      <FilteredChildren filterByType="div">
        <div>One</div>
        <span>Two</span>
        <div>Three</div>
      </FilteredChildren>
    );
    expect(screen.getByText('One')).toBeInTheDocument();
    expect(screen.getByText('Three')).toBeInTheDocument();
    expect(screen.queryByText('Two')).not.toBeInTheDocument();
  });

  test('filters by props object', () => {
    render(
      <FilteredChildren filterByProps={{ active: true }}>
        <Item label="A" active />
        <Item label="B" active={false} />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
  });

  test('filters by props function', () => {
    render(
      <FilteredChildren filterByProps={(props) => props.label === 'A'}>
        <Item label="A" />
        <Item label="B" />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
  });

  test('filters by key using props object', () => {
    render(
      <FilteredChildren filterByProps={{ key: 'key1' }}>
        <Item key="key1" label="Keep" />
        <Item key="key2" label="Drop" />
      </FilteredChildren>
    );
    expect(screen.getByText('Keep')).toBeInTheDocument();
    expect(screen.queryByText('Drop')).not.toBeInTheDocument();
  });

  test('combines multiple filters (type + props)', () => {
    render(
      <FilteredChildren filterByType={Item} filterByProps={{ active: true }}>
        <Item label="A" active />
        <Item label="B" active={false} />
        <Other label="C" />
      </FilteredChildren>
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
    expect(screen.queryByText('C')).not.toBeInTheDocument();
  });

  test('renders nothing when nothing matches', () => {
    render(
      <FilteredChildren filterByProps={{ missing: true }}>
        <Item label="A" />
        <Item label="B" />
      </FilteredChildren>
    );
    expect(screen.queryByText('A')).not.toBeInTheDocument();
    expect(screen.queryByText('B')).not.toBeInTheDocument();
  });

  test('handles non-React elements gracefully', () => {
    render(
      <FilteredChildren filterByType="div">
        {null}
        {undefined}
        {false}
        <div>Hello</div>
      </FilteredChildren>
    );
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
