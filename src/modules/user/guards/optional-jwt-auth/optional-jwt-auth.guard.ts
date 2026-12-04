import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthenticatedRequest } from '../../models/auth-request.models';
import { JwtAuthGuard } from '../jwt-auth/jwt-auth.guard';

/**
 * For routes open to guests that still need to know a logged-in user (e.g.
 * checkout): no `Authorization` header passes as a guest, while a sent token
 * is verified as strictly as by `JwtAuthGuard`, so an expired one gets a 401
 * the client can refresh on instead of silently turning into a guest.
 */
@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.headers.authorization) {
      return true;
    }

    return super.canActivate(context);
  }
}
