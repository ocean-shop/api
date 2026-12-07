import { Request } from 'express';
import { TokenType } from './auth.models';

export type JwtPayload = {
  sub: string;
  email: string | null;
  role?: string | null;
  mobileNumber: string | null;
  type?: TokenType;
  /** Id of the `user_sessions` row; the token stops working once it is revoked. */
  sid?: string;
};

export type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};

/** The parts of a user the access guard re-checks on every request. */
export type UserAuthState = {
  isActive: boolean;
  role: string | null;
};
