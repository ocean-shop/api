import {
  isTrueClaim,
  normalizeFullName,
  parseClientIds,
} from './oauth.helpers';

describe('oauth helpers', () => {
  describe('parseClientIds', () => {
    it('should split, trim and drop blank ids', () => {
      expect(parseClientIds(' web.id , ,ios.id,')).toEqual([
        'web.id',
        'ios.id',
      ]);
    });

    it('should return an empty list for a missing value', () => {
      expect(parseClientIds(undefined)).toEqual([]);
    });
  });

  describe('isTrueClaim', () => {
    it('should accept a boolean true and the string "true"', () => {
      expect(isTrueClaim(true)).toBe(true);
      expect(isTrueClaim('true')).toBe(true);
    });

    it('should reject false, "false" and a missing claim', () => {
      expect(isTrueClaim(false)).toBe(false);
      expect(isTrueClaim('false')).toBe(false);
      expect(isTrueClaim(undefined)).toBe(false);
    });
  });

  describe('normalizeFullName', () => {
    it('should trim the name', () => {
      expect(normalizeFullName('  Taras  ')).toBe('Taras');
    });

    it('should return null for blank or missing names', () => {
      expect(normalizeFullName('   ')).toBeNull();
      expect(normalizeFullName(undefined)).toBeNull();
    });
  });
});
