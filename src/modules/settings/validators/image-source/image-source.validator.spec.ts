import { ValidationArguments } from 'class-validator';
import { IMAGE_MESSAGES } from '../../../catalog/constants/image-messages.constants';
import { ImageSourceConstraint } from './image-source.validator';

const argsFor = (value: unknown): ValidationArguments =>
  ({ value }) as ValidationArguments;

describe('ImageSourceConstraint', () => {
  const constraint = new ImageSourceConstraint();

  it.each(['https://cdn.example.com/logo.png', 'data:image/png;base64,AAAA'])(
    'should accept %s',
    (value) => {
      expect(constraint.validate(value)).toBe(true);
    },
  );

  it.each([
    ['a number', 123],
    ['null', null],
    ['an empty string', ''],
    ['a malformed data URI', 'data:image/png;base64,@@@'],
    ['an ftp URL', 'ftp://cdn.example.com/logo.png'],
  ])('should reject %s', (_label, value) => {
    expect(constraint.validate(value)).toBe(false);
  });

  it('should report the data URI message', () => {
    expect(
      constraint.defaultMessage(argsFor('data:image/png;base64,@@@')),
    ).toBe(IMAGE_MESSAGES.INVALID_DATA_URI);
  });

  it('should report the URL message', () => {
    expect(constraint.defaultMessage(argsFor('ftp://x.com/a.png'))).toBe(
      IMAGE_MESSAGES.INVALID_URL,
    );
  });
});
