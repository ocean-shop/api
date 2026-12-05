import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createPublicKey } from 'crypto';
import { AUTH_MESSAGES } from '../../constants/auth-messages.constants';
import {
  APPLE_JWKS_URI,
  APPLE_KEYS_FETCH_TIMEOUT_MS,
  APPLE_KEYS_MIN_REFETCH_MS,
  APPLE_KEYS_TTL_MS,
  PUBLIC_KEY_EXPORT_OPTIONS,
} from '../../constants/oauth.constants';
import { AppleJwk, AppleJwksResponse } from '../../models/oauth.models';

/** Apple's ID token signing keys as PEM, cached in memory by `kid`. */
@Injectable()
export class AppleKeysService {
  private readonly logger = new Logger(AppleKeysService.name);
  private keys = new Map<string, string>();
  private fetchedAt = 0;

  async getPublicKey(kid: string): Promise<string> {
    if (this.isStale() || (!this.keys.has(kid) && this.canRefetch())) {
      await this.refreshKeys();
    }

    const key = this.keys.get(kid);
    if (!key) {
      throw new UnauthorizedException(AUTH_MESSAGES.SOCIAL_TOKEN_INVALID);
    }
    return key;
  }

  private isStale(): boolean {
    return Date.now() - this.fetchedAt > APPLE_KEYS_TTL_MS;
  }

  private canRefetch(): boolean {
    return Date.now() - this.fetchedAt > APPLE_KEYS_MIN_REFETCH_MS;
  }

  private async refreshKeys(): Promise<void> {
    const jwks = await this.fetchJwks();

    this.keys = new Map(
      (jwks.keys ?? []).map((jwk) => [jwk.kid, this.toPem(jwk)]),
    );
    this.fetchedAt = Date.now();
  }

  private async fetchJwks(): Promise<AppleJwksResponse> {
    try {
      const response = await fetch(APPLE_JWKS_URI, {
        signal: AbortSignal.timeout(APPLE_KEYS_FETCH_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return (await response.json()) as AppleJwksResponse;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch Apple signing keys: ${message}`);
      throw new ServiceUnavailableException(
        AUTH_MESSAGES.SOCIAL_PROVIDER_UNAVAILABLE,
      );
    }
  }

  private toPem(jwk: AppleJwk): string {
    return createPublicKey({ key: jwk, format: 'jwk' })
      .export(PUBLIC_KEY_EXPORT_OPTIONS)
      .toString();
  }
}
