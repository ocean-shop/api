import { normalizeIp, resolveClientIp } from './client-ip.helpers';

describe('client-ip.helpers', () => {
  describe('normalizeIp', () => {
    it('should unwrap an IPv4-mapped IPv6 address', () => {
      expect(normalizeIp('::ffff:93.183.214.27')).toBe('93.183.214.27');
    });

    it('should keep a plain IPv4 or IPv6 address', () => {
      expect(normalizeIp('93.183.214.27')).toBe('93.183.214.27');
      expect(normalizeIp('2001:db8::1')).toBe('2001:db8::1');
    });

    it('should keep an address that only looks mapped', () => {
      expect(normalizeIp('::ffff:abcd')).toBe('::ffff:abcd');
    });
  });

  describe('resolveClientIp', () => {
    it('should prefer a valid forwarded address', () => {
      expect(resolveClientIp(' 93.183.214.27 ', '10.0.0.1')).toBe(
        '93.183.214.27',
      );
    });

    it('should fall back to the socket address when the header is invalid', () => {
      expect(resolveClientIp('not-an-ip', '::ffff:10.0.0.1')).toBe('10.0.0.1');
    });

    it('should fall back when the header is missing', () => {
      expect(resolveClientIp(undefined, '10.0.0.1')).toBe('10.0.0.1');
    });

    it('should return undefined when nothing is known', () => {
      expect(resolveClientIp(undefined, undefined)).toBeUndefined();
    });
  });
});
