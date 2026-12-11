import { BadRequestException } from '@nestjs/common';
import { ParseContentPageKeyPipe } from './parse-content-page-key.pipe';

describe('ParseContentPageKeyPipe', () => {
  const pipe = new ParseContentPageKeyPipe();

  it('should pass a known page key through', () => {
    expect(pipe.transform('home-hero')).toBe('home-hero');
  });

  it('should reject an unknown page key', () => {
    expect(() => pipe.transform('admin')).toThrow(BadRequestException);
  });
});
