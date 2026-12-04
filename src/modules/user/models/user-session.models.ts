export type IpLocation = {
  /** ISO 3166-1 alpha-2, e.g. `UA`. */
  countryCode: string;
  /** English city name from the GeoLite database, when known. */
  city: string | null;
};

/** One live session as the storefront's "active sessions" page shows it. */
export type ClientSessionResponse = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  location: IpLocation | null;
  createdAt: Date;
  expiresAt: Date;
  /** The session the request's access token belongs to. */
  isCurrent: boolean;
};
