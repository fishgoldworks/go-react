import { cleanup, render, screen } from '@testing-library/react';
import { Container, isValidDomProp, pickValidDomProps } from 'go-react';

afterEach(cleanup);

test.each(['button', 'input', 'select', 'textarea', 'fieldset', 'object', 'output'])(
  '%s retains an explicit form owner outside the form',
  (tag) => {
    render(
      <>
        <form id="profile" data-testid="owner" />
        <Container as={tag} form="profile" data-testid="control" />
      </>
    );
    const control = screen.getByTestId('control');
    expect(control.getAttribute('form')).toBe('profile');
    expect(control.form).toBe(screen.getByTestId('owner'));
  }
);

test.each(['button', 'input'])('%s retains submit overrides and removes a false validation override', (tag) => {
  const props = {
    as: tag,
    type: 'submit',
    form: 'profile',
    formAction: '/preview',
    formMethod: 'post',
    formEncType: 'multipart/form-data',
    formTarget: 'preview',
    formNoValidate: true,
    'data-testid': 'submitter'
  };
  const view = render(<Container {...props} />);
  const submitter = screen.getByTestId('submitter');
  expect(submitter.getAttribute('formaction')).toBe('/preview');
  expect(submitter.getAttribute('formmethod')).toBe('post');
  expect(submitter.getAttribute('formenctype')).toBe('multipart/form-data');
  expect(submitter.getAttribute('formtarget')).toBe('preview');
  expect(submitter.formNoValidate).toBe(true);
  view.rerender(<Container {...props} formNoValidate={false} />);
  expect(submitter.formNoValidate).toBe(false);
  expect(submitter.hasAttribute('formnovalidate')).toBe(false);
});

test.each(['input', 'textarea', 'div'])('%s retains keyboard hints without forwarding application props', (tag) => {
  render(
    <Container as={tag} data-testid="keyboard" inputMode="numeric" enterKeyHint="next" applicationState="private" />
  );
  const element = screen.getByTestId('keyboard');
  expect(element.getAttribute('inputmode')).toBe('numeric');
  expect(element.getAttribute('enterkeyhint')).toBe('next');
  expect(element.hasAttribute('applicationState')).toBe(false);
});

test.each(['details', 'dialog'])('%s preserves native open state and closes when open becomes false', (tag) => {
  const view = render(<Container as={tag} data-testid="disclosure" open />);
  const element = screen.getByTestId('disclosure');
  expect(element.open).toBe(true);
  view.rerender(<Container as={tag} data-testid="disclosure" open={false} />);
  expect(screen.getByTestId('disclosure')).toBe(element);
  expect(element.open).toBe(false);
  expect(element.hasAttribute('open')).toBe(false);
});

test('new element-specific names remain filtered on unrelated tags', () => {
  const props = {
    form: 'profile',
    formAction: '/preview',
    formMethod: 'post',
    formEncType: 'text/plain',
    formTarget: '_self',
    formNoValidate: true,
    open: true,
    applicationState: 42
  };
  expect(pickValidDomProps(props, 'div')).toEqual({});
  for (const name of Object.keys(props)) expect(isValidDomProp(name)).toBe(false);
  expect(isValidDomProp('formAction', 'textarea')).toBe(false);
  expect(isValidDomProp('open', 'button')).toBe(false);
  expect(isValidDomProp('inputMode')).toBe(true);
  expect(isValidDomProp('enterKeyHint')).toBe(true);
  expect(isValidDomProp('formAction', 'BUTTON')).toBe(true);
});
