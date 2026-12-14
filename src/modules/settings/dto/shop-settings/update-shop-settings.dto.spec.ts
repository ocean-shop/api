import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IMAGE_MESSAGES } from '../../../catalog/constants/image-messages.constants';
import { IMAGE_MAX_LENGTH } from '../../../catalog/constants/product-image.constants';
import { UpdateShopSettingsDto } from './update-shop-settings.dto';

const validateLogo = async (logo?: unknown) => {
  const dto = plainToInstance(
    UpdateShopSettingsDto,
    logo === undefined ? {} : { logo },
  );
  const errors = await validate(dto);

  return errors.filter((error) => error.property === 'logo');
};

const messagesOf = (errors: Awaited<ReturnType<typeof validateLogo>>) =>
  errors.flatMap((error) => Object.values(error.constraints ?? {}));

describe('UpdateShopSettingsDto logo', () => {
  it.each([
    ['an http(s) URL', 'https://cdn.example.com/logo.png'],
    ['a base64 data URI', 'data:image/png;base64,AAAA'],
    ['null', null],
    ['an omitted field', undefined],
  ])('should accept %s', async (_label, logo) => {
    await expect(validateLogo(logo)).resolves.toEqual([]);
  });

  it('should reject an empty string', async () => {
    const errors = await validateLogo('');

    expect(errors).toHaveLength(1);
  });

  it('should reject a number', async () => {
    const errors = await validateLogo(123);

    expect(errors).toHaveLength(1);
  });

  it('should reject a value longer than IMAGE_MAX_LENGTH', async () => {
    const errors = await validateLogo(
      `https://cdn.example.com/${'a'.repeat(IMAGE_MAX_LENGTH)}`,
    );

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });

  it('should reject a malformed data URI', async () => {
    const errors = await validateLogo('data:image/png;base64,@@@');

    expect(messagesOf(errors)).toContain(IMAGE_MESSAGES.INVALID_DATA_URI);
  });

  it.each(['ftp://cdn.example.com/logo.png', 'logo.png', 'not a url'])(
    'should reject the non-http(s) value %s',
    async (logo) => {
      const errors = await validateLogo(logo);

      expect(messagesOf(errors)).toContain(IMAGE_MESSAGES.INVALID_URL);
    },
  );
});
