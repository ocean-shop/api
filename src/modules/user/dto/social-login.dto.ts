import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  ID_TOKEN_MAX_LENGTH,
  NONCE_MAX_LENGTH,
} from '../constants/oauth.constants';

export class SocialLoginDto {
  @ApiProperty({
    description: 'ID token (JWT) the provider issued to the storefront',
    maxLength: ID_TOKEN_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(ID_TOKEN_MAX_LENGTH)
  readonly idToken: string;

  @ApiProperty({
    description:
      'Nonce the storefront passed to the provider; must match the token claim',
    maxLength: NONCE_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(NONCE_MAX_LENGTH)
  readonly nonce: string;

  @ApiProperty({
    example: '3f1c2b9e-8a4d-4e2f-9b1a-2c3d4e5f6a7b',
    format: 'uuid',
    description: 'Shop the client signs in to; the client is bound to it',
  })
  @IsUUID()
  readonly shopId: string;
}
