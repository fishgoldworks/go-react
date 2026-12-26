import isValidDomProp from '../../../src/util/isValidDomProp';

describe('isValidDomProp', () => {
  describe('data-* and aria-* attributes', () => {
    test('allows data-* attributes for any type', () => {
      expect(isValidDomProp('data-test-id', 'div')).toBe(true);
      expect(isValidDomProp('data-something', 'input')).toBe(true);
      expect(isValidDomProp('data-whatever', 'custom')).toBe(true);
      // even with type omitted
      expect(isValidDomProp('data-foo')).toBe(true);
    });

    test('allows aria-* attributes for any type', () => {
      expect(isValidDomProp('aria-label', 'button')).toBe(true);
      expect(isValidDomProp('aria-hidden', 'img')).toBe(true);
      expect(isValidDomProp('aria-expanded', 'custom')).toBe(true);
      // type omitted
      expect(isValidDomProp('aria-checked')).toBe(true);
    });
  });

  describe('event handlers', () => {
    test('allows React-style event handlers (onXxx)', () => {
      expect(isValidDomProp('onClick', 'div')).toBe(true);
      expect(isValidDomProp('onChange', 'input')).toBe(true);
      expect(isValidDomProp('onMouseEnter', 'button')).toBe(true);
      // type omitted
      expect(isValidDomProp('onFocus')).toBe(true);
    });

    test('does not treat lowercase "onclick" as an event handler', () => {
      expect(isValidDomProp('onclick', 'div')).toBe(false);
      expect(isValidDomProp('onclick')).toBe(false);
    });
  });

  describe('internal props that should never be forwarded', () => {
    test('rejects children', () => {
      expect(isValidDomProp('children', 'div')).toBe(false);
      expect(isValidDomProp('children', 'input')).toBe(false);
      expect(isValidDomProp('children')).toBe(false);
    });

    test('rejects dangerouslySetInnerHTML', () => {
      expect(isValidDomProp('dangerouslySetInnerHTML', 'div')).toBe(false);
      expect(isValidDomProp('dangerouslySetInnerHTML', 'span')).toBe(false);
      expect(isValidDomProp('dangerouslySetInnerHTML')).toBe(false);
    });
  });

  describe('global attributes', () => {
    test('allows generic React DOM props on various elements', () => {
      // className, id, style, etc.
      expect(isValidDomProp('className', 'div')).toBe(true);
      expect(isValidDomProp('id', 'span')).toBe(true);
      expect(isValidDomProp('style', 'section')).toBe(true);
      expect(isValidDomProp('title', 'button')).toBe(true);
      expect(isValidDomProp('hidden', 'p')).toBe(true);
    });

    test('allows link / navigation-ish globals', () => {
      expect(isValidDomProp('href', 'a')).toBe(true);
      expect(isValidDomProp('target', 'a')).toBe(true);
      expect(isValidDomProp('rel', 'a')).toBe(true);
    });

    test('allows form-related globals on multiple elements', () => {
      expect(isValidDomProp('name', 'input')).toBe(true);
      expect(isValidDomProp('type', 'input')).toBe(true);
      expect(isValidDomProp('value', 'input')).toBe(true);
      expect(isValidDomProp('defaultValue', 'input')).toBe(true);
      expect(isValidDomProp('disabled', 'button')).toBe(true);
    });

    test('allows misc global attributes like src, alt, width, height', () => {
      expect(isValidDomProp('src', 'img')).toBe(true);
      expect(isValidDomProp('alt', 'img')).toBe(true);
      expect(isValidDomProp('width', 'img')).toBe(true);
      expect(isValidDomProp('height', 'video')).toBe(true);
    });

    test('still allows global attributes when type is omitted', () => {
      expect(isValidDomProp('className')).toBe(true);
      expect(isValidDomProp('id')).toBe(true);
      expect(isValidDomProp('href')).toBe(true);
      expect(isValidDomProp('src')).toBe(true);
    });
  });

  describe('element-specific attributes', () => {
    describe('input', () => {
      test('allows input-specific attributes', () => {
        expect(isValidDomProp('min', 'input')).toBe(true);
        expect(isValidDomProp('max', 'input')).toBe(true);
        expect(isValidDomProp('step', 'input')).toBe(true);
        expect(isValidDomProp('pattern', 'input')).toBe(true);
        expect(isValidDomProp('checked', 'input')).toBe(true);
        expect(isValidDomProp('multiple', 'input')).toBe(true);
        expect(isValidDomProp('accept', 'input')).toBe(true);
        expect(isValidDomProp('maxLength', 'input')).toBe(true);
        expect(isValidDomProp('minLength', 'input')).toBe(true);
      });

      test('does not allow textarea-only attributes on input', () => {
        expect(isValidDomProp('rows', 'input')).toBe(false);
        expect(isValidDomProp('cols', 'input')).toBe(false);
      });

      test('does not treat input-specific attributes as valid when type is omitted', () => {
        expect(isValidDomProp('min')).toBe(false);
        expect(isValidDomProp('max')).toBe(false);
      });
    });

    describe('textarea', () => {
      test('allows textarea-specific attributes', () => {
        expect(isValidDomProp('rows', 'textarea')).toBe(true);
        expect(isValidDomProp('cols', 'textarea')).toBe(true);
        expect(isValidDomProp('wrap', 'textarea')).toBe(true);
        expect(isValidDomProp('maxLength', 'textarea')).toBe(true);
        expect(isValidDomProp('minLength', 'textarea')).toBe(true);
      });

      test('does not allow input-only attributes on textarea', () => {
        expect(isValidDomProp('min', 'textarea')).toBe(false);
        expect(isValidDomProp('max', 'textarea')).toBe(false);
        expect(isValidDomProp('step', 'textarea')).toBe(false);
        expect(isValidDomProp('pattern', 'textarea')).toBe(false);
        expect(isValidDomProp('checked', 'textarea')).toBe(false);
      });
    });

    describe('select', () => {
      test('allows select-specific attributes', () => {
        expect(isValidDomProp('multiple', 'select')).toBe(true);
        expect(isValidDomProp('size', 'select')).toBe(true);
        expect(isValidDomProp('value', 'select')).toBe(true);
        expect(isValidDomProp('defaultValue', 'select')).toBe(true);
      });

      test('does not allow unrelated attributes', () => {
        expect(isValidDomProp('rows', 'select')).toBe(false);
      });
    });

    describe('img', () => {
      test('allows img-specific attributes', () => {
        expect(isValidDomProp('loading', 'img')).toBe(true);
        expect(isValidDomProp('decoding', 'img')).toBe(true);
        expect(isValidDomProp('sizes', 'img')).toBe(true);
      });

      test('does not allow form-only attributes', () => {
        expect(isValidDomProp('method', 'img')).toBe(false);
        expect(isValidDomProp('encType', 'img')).toBe(false);
      });
    });

    describe('form', () => {
      test('allows form-specific attributes', () => {
        expect(isValidDomProp('action', 'form')).toBe(true);
        expect(isValidDomProp('method', 'form')).toBe(true);
        expect(isValidDomProp('encType', 'form')).toBe(true);
        expect(isValidDomProp('noValidate', 'form')).toBe(true);
      });

      test('does not allow input-only attributes on form', () => {
        expect(isValidDomProp('min', 'form')).toBe(false);
        expect(isValidDomProp('max', 'form')).toBe(false);
      });
    });

    describe('button', () => {
      test('allows button-specific attributes', () => {
        expect(isValidDomProp('type', 'button')).toBe(true);
        expect(isValidDomProp('value', 'button')).toBe(true);
        expect(isValidDomProp('autoFocus', 'button')).toBe(true);
        expect(isValidDomProp('disabled', 'button')).toBe(true);
      });

      test('does not allow textarea-only attributes on button', () => {
        expect(isValidDomProp('rows', 'button')).toBe(false);
        expect(isValidDomProp('cols', 'button')).toBe(false);
      });
    });
  });

  describe('tag name handling', () => {
    test('handles uppercase tag names by normalising to lowercase', () => {
      expect(isValidDomProp('min', 'INPUT')).toBe(true);
      expect(isValidDomProp('rows', 'TEXTAREA')).toBe(true);
      expect(isValidDomProp('type', 'BUTTON')).toBe(true);
    });

    test('unknown tag still gets global props but not element-specific ones', () => {
      expect(isValidDomProp('className', 'custom-element')).toBe(true); // global
      expect(isValidDomProp('min', 'custom-element')).toBe(false); // input-specific
      expect(isValidDomProp('rows', 'custom-element')).toBe(false); // textarea-specific
    });
  });

  describe('non-string type vs omitted type', () => {
    test('with non-string type: only global/data/aria/events are allowed', () => {
      const type = { some: 'component' };

      // Global allowed
      expect(isValidDomProp('className', type)).toBe(true);
      expect(isValidDomProp('id', type)).toBe(true);

      // data-* / aria-* allowed
      expect(isValidDomProp('data-foo', type)).toBe(true);
      expect(isValidDomProp('aria-hidden', type)).toBe(true);

      // events allowed
      expect(isValidDomProp('onClick', type)).toBe(true);

      // element-specific attributes are not allowed (no tag)
      expect(isValidDomProp('min', type)).toBe(false);
      expect(isValidDomProp('rows', type)).toBe(false);

      // internal props still rejected
      expect(isValidDomProp('children', type)).toBe(false);
      expect(isValidDomProp('dangerouslySetInnerHTML', type)).toBe(false);
    });

    test('with omitted type: behaves like non-string type', () => {
      // Global allowed
      expect(isValidDomProp('className')).toBe(true);
      expect(isValidDomProp('id')).toBe(true);

      // element-specific not allowed
      expect(isValidDomProp('min')).toBe(false);
      expect(isValidDomProp('rows')).toBe(false);
    });
  });

  describe('fallback behaviour', () => {
    test('returns false for unknown non-global, non-element-specific props', () => {
      expect(isValidDomProp('someRandomProp', 'div')).toBe(false);
      expect(isValidDomProp('fooBarBaz', 'span')).toBe(false);
      expect(isValidDomProp('someRandomProp')).toBe(false);
    });
  });
});
