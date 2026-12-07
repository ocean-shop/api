import {
  normalizeEmail,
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

  describe('normalizeFullName', () => {
    it('should trim the name', () => {
      expect(normalizeFullName('  Taras  ')).toBe('Taras');
    });

    it('should return null for blank or missing names', () => {
      expect(normalizeFullName('   ')).toBeNull();
      expect(normalizeFullName(undefined)).toBeNull();
    });
  });

  describe('normalizeEmail', () => {
    it('should trim and lower-case the email', () => {
      expect(normalizeEmail(' Client@Example.COM ')).toBe('client@example.com');
    });

    it('should return null for blank or missing emails', () => {
      expect(normalizeEmail('  ')).toBeNull();
      expect(normalizeEmail(undefined)).toBeNull();
    });
  });
});
