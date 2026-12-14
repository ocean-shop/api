import { IMAGE_MESSAGES } from '../../../catalog/constants/image-messages.constants';
import { getImageSourceError, isImageDataUri } from './image-source.helpers';

describe('image-source helpers', () => {
  describe('isImageDataUri', () => {
    it('should be true for an image data URI', () => {
      expect(isImageDataUri('data:image/png;base64,AAAA')).toBe(true);
    });

    it.each(['https://cdn.example.com/logo.png', 'data:text/plain;base64,AA'])(
      'should be false for %s',
      (value) => {
        expect(isImageDataUri(value)).toBe(false);
      },
    );
  });

  describe('getImageSourceError', () => {
    it.each([
      'data:image/png;base64,AAAA',
      'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      'https://cdn.example.com/logo.png',
      'http://cdn.example.com/logo.png',
    ])('should return null for valid %s', (value) => {
      expect(getImageSourceError(value)).toBeNull();
    });

    it.each([
      'data:image/png;base64,',
      'data:image/png;base64,@@@',
      'data:image/png,AAAA',
    ])('should return INVALID_DATA_URI for %s', (value) => {
      expect(getImageSourceError(value)).toBe(IMAGE_MESSAGES.INVALID_DATA_URI);
    });

    it.each([
      'ftp://cdn.example.com/logo.png',
      'cdn.example.com/logo.png',
      'not a url',
    ])('should return INVALID_URL for %s', (value) => {
      expect(getImageSourceError(value)).toBe(IMAGE_MESSAGES.INVALID_URL);
    });
  });
});
