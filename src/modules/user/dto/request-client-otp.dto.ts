import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestClientOtpDto {
  @ApiProperty({
    example: '+380991234567',
    description:
      'Email or Ukrainian phone number in +380XXXXXXXXX, 380XXXXXXXXX, or 0XXXXXXXXX format',
  })
  @IsString()
  @IsNotEmpty()
  readonly login: string;

  @ApiPropertyOptional({
    example: '3f1c2b9e-8a4d-4e2f-9b1a-2c3d4e5f6a7b',
    format: 'uuid',
    description:
      'Shop whose email copy the code email uses; the defaults without it',
  })
  @IsOptional()
  @IsUUID()
  readonly shopId?: string;
}
