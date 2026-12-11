import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
} from 'class-validator';
import {
  CONTENT_BULK_KEYS_MAX,
  CONTENT_PAGE_KEYS,
} from '../../constants/content-pages.constants';
import type { ContentPageKey } from '../../models/content.models';

export class GetPageContentsQueryDto {
  @ApiProperty({
    description: 'Comma-separated page keys',
    example: 'site,faq',
    type: String,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((key) => key.trim())
          .filter(Boolean)
      : value,
  )
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(CONTENT_BULK_KEYS_MAX)
  @ArrayUnique()
  @IsIn(CONTENT_PAGE_KEYS, { each: true })
  readonly keys: ContentPageKey[];
}
