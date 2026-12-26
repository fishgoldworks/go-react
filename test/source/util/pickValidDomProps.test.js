import React from 'react';
import pickValidDomProps from '../../../src/util/pickValidDomProps';

describe('pickValidDomProps', () => {
  test('returns null when props is null', () => {
    expect(pickValidDomProps(null, 'div')).toBeNull();
  });

  test('returns undefined when props is undefined', () => {
    expect(pickValidDomProps(undefined, 'div')).toBeUndefined();
  });

  test('returns an empty object when tag is not a string', () => {
    const props = {
      id: 'foo',
      'data-test': 'bar'
    };

    // non-string tag (e.g. React.Fragment or a component) -> {}
    expect(pickValidDomProps(props, React.Fragment)).toEqual({});
    expect(pickValidDomProps(props, () => null)).toEqual({});
    expect(pickValidDomProps(props, 123)).toEqual({});
  });

  test('keeps only valid global + data/aria/event props for a div', () => {
    const props = {
      id: 'root',
      className: 'container',
      style: { color: 'red' },
      'data-test-id': 'abc',
      'aria-label': 'label',
      onClick: jest.fn(),
      children: 'should be removed',
      dangerouslySetInnerHTML: { __html: '<b>no</b>' },
      foo: 'bar',
      baz: 123
    };

    const result = pickValidDomProps(props, 'div');

    expect(result).toEqual({
      id: 'root',
      className: 'container',
      style: { color: 'red' },
      'data-test-id': 'abc',
      'aria-label': 'label',
      onClick: props.onClick
    });
    expect(result.children).toBeUndefined();
    expect(result.dangerouslySetInnerHTML).toBeUndefined();
    expect(result.foo).toBeUndefined();
    expect(result.baz).toBeUndefined();
  });

  test('applies input-specific attributes correctly', () => {
    const props = {
      id: 'age',
      type: 'number',
      min: 0,
      max: 10,
      step: 1,
      rows: 4, // textarea-only
      cols: 5, // textarea-only
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'input');

    expect(result).toEqual({
      id: 'age',
      type: 'number',
      min: 0,
      max: 10,
      step: 1
    });
  });

  test('applies textarea-specific attributes correctly', () => {
    const props = {
      id: 'description',
      rows: 4,
      cols: 40,
      wrap: 'soft',
      maxLength: 200,
      minLength: 10,
      placeholder: 'Type here...',
      min: 0, // input-only
      max: 10 // input-only
    };

    const result = pickValidDomProps(props, 'textarea');

    expect(result).toEqual({
      id: 'description',
      rows: 4,
      cols: 40,
      wrap: 'soft',
      maxLength: 200,
      minLength: 10,
      placeholder: 'Type here...'
    });
  });

  test('applies select-specific attributes and keeps global ones', () => {
    const props = {
      id: 'country',
      multiple: true,
      size: 5,
      value: 'nz',
      defaultValue: 'au',
      alt: 'ignored?', // alt is in GLOBAL_ATTRIBUTES so should be kept
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'select');

    expect(result).toEqual({
      id: 'country',
      multiple: true,
      size: 5,
      value: 'nz',
      defaultValue: 'au',
      alt: 'ignored?'
    });
  });

  test('applies img-specific attributes and keeps global ones', () => {
    const props = {
      src: '/logo.png',
      alt: 'Logo',
      loading: 'lazy',
      decoding: 'async',
      sizes: '(max-width: 600px) 100vw, 600px',
      width: 100,
      height: 50,
      onLoad: jest.fn(),
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'img');

    expect(result).toEqual({
      src: '/logo.png',
      alt: 'Logo',
      loading: 'lazy',
      decoding: 'async',
      sizes: '(max-width: 600px) 100vw, 600px',
      width: 100,
      height: 50,
      onLoad: props.onLoad
    });
  });

  test('applies button-specific attributes and keeps global ones', () => {
    const props = {
      type: 'button',
      value: 'Click',
      autoFocus: true,
      disabled: true,
      id: 'submit-btn',
      'data-test-id': 'submit',
      onClick: jest.fn(),
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'button');

    expect(result).toEqual({
      type: 'button',
      value: 'Click',
      autoFocus: true,
      disabled: true,
      id: 'submit-btn',
      'data-test-id': 'submit',
      onClick: props.onClick
    });
  });

  test('always keeps data-* and aria-* attributes even if not in maps', () => {
    const props = {
      'data-custom': 'x',
      'data-whatever': 'y',
      'aria-label': 'z',
      'aria-hidden': 'true',
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'span');

    expect(result).toEqual({
      'data-custom': 'x',
      'data-whatever': 'y',
      'aria-label': 'z',
      'aria-hidden': 'true'
    });
  });

  test('always keeps event handler props (onClick, onChange, etc.)', () => {
    const props = {
      onClick: jest.fn(),
      onChange: jest.fn(),
      onMouseEnter: jest.fn(),
      foo: 'bar'
    };

    const result = pickValidDomProps(props, 'div');

    expect(result).toEqual({
      onClick: props.onClick,
      onChange: props.onChange,
      onMouseEnter: props.onMouseEnter
    });
  });
});
