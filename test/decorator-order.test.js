import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDecorator } from 'go-react';

afterEach(cleanup);

const Panel = ({ children }) => <section data-testid="panel">{children}</section>;
const Theme = ({ children }) => <div data-testid="theme">{children}</div>;
function Editor() {
  const [value, setValue] = React.useState('draft');
  return <input aria-label="editor" value={value} onChange={(event) => setValue(event.target.value)} />;
}

test('an explicit decorator order overrides prop and mapping order without resetting child state', () => {
  const Decorate = createDecorator({ theme: Theme, panel: Panel }, { order: ['panel', 'theme'] });
  const view = render(
    <Decorate panel theme>
      <Editor />
    </Decorate>
  );
  const editor = screen.getByRole('textbox', { name: 'editor' });
  expect(screen.getByTestId('theme').contains(screen.getByTestId('panel'))).toBe(true);
  fireEvent.change(editor, { target: { value: 'unsaved edit' } });
  view.rerender(
    <Decorate theme panel>
      <Editor />
    </Decorate>
  );
  expect(screen.getByTestId('theme').contains(screen.getByTestId('panel'))).toBe(true);
  expect(screen.getByRole('textbox', { name: 'editor' })).toBe(editor);
  expect(editor.value).toBe('unsaved edit');
});

test('without an explicit order, callers can select nesting through prop order', () => {
  const Decorate = createDecorator({ panel: Panel, theme: Theme });
  const view = render(
    <Decorate panel theme>
      content
    </Decorate>
  );
  expect(screen.getByTestId('theme').contains(screen.getByTestId('panel'))).toBe(true);
  view.rerender(
    <Decorate theme panel>
      content
    </Decorate>
  );
  expect(screen.getByTestId('panel').contains(screen.getByTestId('theme'))).toBe(true);
});
