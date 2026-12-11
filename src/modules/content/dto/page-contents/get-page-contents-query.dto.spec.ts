import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetPageContentsQueryDto } from './get-page-contents-query.dto';

const parse = async (keys: unknown) => {
  const dto = plainToInstance(GetPageContentsQueryDto, { keys });
  const errors = await validate(dto);

  return { dto, errors };
};

describe('GetPageContentsQueryDto', () => {
  it('should split comma-separated keys', async () => {
    const { dto, errors } = await parse(' site, faq ,');

    expect(errors).toHaveLength(0);
    expect(dto.keys).toEqual(['site', 'faq']);
  });

  it('should accept repeated query params as an array', async () => {
    const { dto, errors } = await parse(['site', 'faq']);

    expect(errors).toHaveLength(0);
    expect(dto.keys).toEqual(['site', 'faq']);
  });

  it.each([
    ['an unknown key', 'site,admin'],
    ['duplicate keys', 'faq,faq'],
    ['no keys', ''],
    ['a missing param', undefined],
  ])('should reject %s', async (_case, keys) => {
    const { errors } = await parse(keys);

    expect(errors).not.toHaveLength(0);
  });
});
