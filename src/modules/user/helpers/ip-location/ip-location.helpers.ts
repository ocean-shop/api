import { lookup } from 'geoip-lite';
import { IpLocation } from '../../models/user-session.models';
import { normalizeIp } from '../client-ip/client-ip.helpers';

/**
 * Country (ISO 3166-1 alpha-2) and city of an IP from the bundled GeoLite
 * database; null for private, local or unknown addresses.
 */
export const lookupIpLocation = (ip: string | null): IpLocation | null => {
  if (!ip) return null;

  const result = lookup(normalizeIp(ip));

  if (!result?.country) return null;

  return { countryCode: result.country, city: result.city || null };
};
