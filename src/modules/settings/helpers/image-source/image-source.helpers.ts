import { isURL } from 'class-validator';
import { IMAGE_MESSAGES } from '../../../catalog/constants/image-messages.constants';
import {
  BASE64_IMAGE_DATA_URI_REGEX,
  IMAGE_DATA_URI_PREFIX,
  IMAGE_URL_PROTOCOLS,
} from '../../../catalog/constants/product-image.constants';

export const isImageDataUri = (value: string): boolean =>
  value.startsWith(IMAGE_DATA_URI_PREFIX);

export const getImageSourceError = (value: string): string | null => {
  if (isImageDataUri(value)) {
    return BASE64_IMAGE_DATA_URI_REGEX.test(value)
      ? null
      : IMAGE_MESSAGES.INVALID_DATA_URI;
  }

  return isURL(value, {
    protocols: IMAGE_URL_PROTOCOLS,
    require_protocol: true,
  })
    ? null
    : IMAGE_MESSAGES.INVALID_URL;
};
