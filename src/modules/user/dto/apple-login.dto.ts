import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { FULL_NAME_MAX_LENGTH } from '../constants/oauth.constants';
import { SocialLoginDto } from './social-login.dto';

export class AppleLoginDto extends SocialLoginDto {
  @ApiPropertyOptional({
    example: 'Тарас Шевченко',
    maxLength: FULL_NAME_MAX_LENGTH,
    description:
      'Name Apple hands to the frontend on the first sign-in only (never in the token)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(FULL_NAME_MAX_LENGTH)
  readonly fullName?: string;
}
