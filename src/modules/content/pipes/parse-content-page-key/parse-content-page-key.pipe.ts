import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { CONTENT_MESSAGES } from '../../constants/content-messages.constants';
import { isContentPageKey } from '../../helpers/page-content/page-content.helpers';
import type { ContentPageKey } from '../../models/content.models';

/** Rejects a `:pageKey` route param that is not a known content page. */
@Injectable()
export class ParseContentPageKeyPipe implements PipeTransform<
  unknown,
  ContentPageKey
> {
  transform(value: unknown): ContentPageKey {
    if (!isContentPageKey(value)) {
      throw new BadRequestException(CONTENT_MESSAGES.UNKNOWN_PAGE);
    }

    return value;
  }
}
