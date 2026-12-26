import React, { forwardRef } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import withPersistence from '../../src/withPersistence';
import '@testing-library/jest-dom';

describe('withPersistence', () => {
  const Base = ({ value, onSave }) => (
    <div>
      <span data-testid="value">{value}</span>
      <button onClick={() => onSave?.('new-data')}>Save</button>
    </div>
  );

  test('renders placeholder while loading', async () => {
    const load = jest.fn().mockResolvedValueOnce({ value: 'loaded' });

    const Wrapped = withPersistence(Base, {
      storageKey: 'Base', load,
      save: jest.fn(),
      placeholder: <div data-testid="placeholder">Loading...</div>
    });

    render(<Wrapped />);
    expect(screen.getByTestId('placeholder')).toBeInTheDocument();

    await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('loaded'));
  });

  test('injects loaded data into wrapped component', async () => {
    const load = jest.fn().mockResolvedValueOnce({ value: 'persisted-value' });

    const Wrapped = withPersistence(Base, { storageKey: 'Base', load, save: jest.fn() });
    render(<Wrapped />);

    await waitFor(() => {
      expect(screen.getByTestId('value')).toHaveTextContent('persisted-value');
    });
  });

  test('calls save with new data via onSave callback', async () => {
    const load = jest.fn().mockResolvedValueOnce({ value: 'v1' });
    const save = jest.fn();

    const Wrapped = withPersistence(Base, { storageKey: 'Base', load, save });
    render(<Wrapped />);

    await waitFor(() => expect(screen.getByTestId('value')).toBeInTheDocument());

    await userEvent.click(screen.getByText('Save'));
    expect(save).toHaveBeenCalledWith('Base', 'new-data');
  });

  test('uses custom update prop name', async () => {
    const load = jest.fn().mockResolvedValueOnce({ value: 'xyz' });
    const save = jest.fn();

    const CustomUpdateComponent = ({ value, handleSave }) => (
      <button onClick={() => handleSave('custom-data')}>{value}</button>
    );

    const Wrapped = withPersistence(CustomUpdateComponent, {
      storageKey: 'CustomUpdateComponent', load,
      save,
      onUpdateProp: 'handleSave'
    });

    render(<Wrapped />);
    await waitFor(() => expect(screen.getByRole('button')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button'));
    expect(save).toHaveBeenCalledWith('CustomUpdateComponent', 'custom-data');
  });

  test('warns if load or save is missing', async () => {
    // Missing loaders now enter a terminal error state and report it.
    const logger = { warn: jest.fn(), error: jest.fn() };
    const Wrapped = withPersistence(Base, { storageKey: 'Base' });

    render(<Wrapped logger={logger} />);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Cannot load'));
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Persistence load failed'), expect.any(TypeError));

    await waitFor(() => expect(screen.queryByTestId('value')).not.toBeInTheDocument());

  });

  test('forwards ref if configured', async () => {
    const BaseWithRef = forwardRef((props, ref) => {
      return <div ref={ref} data-testid="ref-test">{props.value}</div>;
    });

    const load = jest.fn().mockResolvedValueOnce({ value: 'with-ref' });

    const Wrapped = withPersistence(BaseWithRef, {
      storageKey: 'BaseWithRef', load,
      save: jest.fn(),
      forwardRef: true
    });

    const ref = React.createRef();
    render(<Wrapped ref={ref} />);

    await waitFor(() => {
      expect(screen.getByTestId('ref-test')).toHaveTextContent('with-ref');
      expect(ref.current).toBe(screen.getByTestId('ref-test'));
    });
  });
});
