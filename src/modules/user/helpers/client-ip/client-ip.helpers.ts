import { isIP } from 'net';
import { IPV4_MAPPED_IPV6_PREFIX } from '../../constants/auth.constants';

/** `::ffff:1.2.3.4` → `1.2.3.4`; any other address is returned as is. */
export const normalizeIp = (ip: string): string =>
  ip.startsWith(IPV4_MAPPED_IPV6_PREFIX) &&
  isIP(ip.slice(IPV4_MAPPED_IPV6_PREFIX.length)) === 4
    ? ip.slice(IPV4_MAPPED_IPV6_PREFIX.length)
    : ip;

/**
 * The visitor IP the storefront forwarded, if it is a valid address; otherwise
 * the socket peer. Only used to label the caller's own session.
 */
export const resolveClientIp = (
  forwardedIp: string | undefined,
  fallbackIp: string | undefined,
): string | undefined => {
  const candidate = forwardedIp?.trim();
  const ip = candidate && isIP(candidate) ? candidate : fallbackIp;

  return ip ? normalizeIp(ip) : undefined;
};
