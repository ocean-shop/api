import { lookup } from 'geoip-lite';
import { lookupIpLocation } from './ip-location.helpers';

jest.mock('geoip-lite', () => ({ lookup: jest.fn() }));

describe('ip-location.helpers', () => {
  const lookupMock = jest.mocked(lookup);

  beforeEach(() => {
    lookupMock.mockReset();
  });

  it('should return the country code and city of a known address', () => {
    lookupMock.mockReturnValue({ country: 'UA', city: 'Lviv' } as never);

    expect(lookupIpLocation('::ffff:93.183.214.27')).toEqual({
      countryCode: 'UA',
      city: 'Lviv',
    });
    expect(lookupMock).toHaveBeenCalledWith('93.183.214.27');
  });

  it('should return a null city when only the country is known', () => {
    lookupMock.mockReturnValue({ country: 'PL', city: '' } as never);

    expect(lookupIpLocation('185.65.134.77')).toEqual({
      countryCode: 'PL',
      city: null,
    });
  });

  it('should return null for an unknown or private address', () => {
    lookupMock.mockReturnValue(null);

    expect(lookupIpLocation('127.0.0.1')).toBeNull();
  });

  it('should return null without an address', () => {
    expect(lookupIpLocation(null)).toBeNull();
    expect(lookupMock).not.toHaveBeenCalled();
  });
});
