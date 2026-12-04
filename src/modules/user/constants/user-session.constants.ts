import { FindOptionsSelect } from 'typeorm';
import { UserSession } from '../entities/user-session.entity';

/** Session columns safe to show in the admin panel (no refresh token hash). */
export const USER_SESSION_PUBLIC_FIELDS: FindOptionsSelect<UserSession> = {
  id: true,
  deviceName: true,
  userAgent: true,
  ipAddress: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
};
