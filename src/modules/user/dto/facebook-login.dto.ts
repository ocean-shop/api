import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ACCESS_TOKEN_MAX_LENGTH } from '../constants/oauth.constants';

export class FacebookLoginDto {
  @ApiProperty({
    description:
      'User access token Facebook Login (JS SDK) gave the storefront; checked against our app id',
    maxLength: ACCESS_TOKEN_MAX_LENGTH,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(ACCESS_TOKEN_MAX_LENGTH)
  readonly accessToken: string;

  @ApiProperty({
    example: '3f1c2b9e-8a4d-4e2f-9b1a-2c3d4e5f6a7b',
    format: 'uuid',
    description: 'Shop the client signs in to; the client is bound to it',
  })
  @IsUUID()
  readonly shopId: string;
}
