import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
  ValidateNested,
} from 'class-validator';
import { IMAGE_MAX_LENGTH } from '../../../catalog/constants/product-image.constants';
import { ImageSourceConstraint } from '../../validators/image-source/image-source.validator';
import { UpdateColorSchemeDto } from './update-color-scheme.dto';

export class UpdateShopSettingsDto {
  @ApiPropertyOptional({ description: 'Offer Ukrposhta delivery at checkout' })
  @IsOptional()
  @IsBoolean()
  readonly useUkrposhta?: boolean;

  @ApiPropertyOptional({ description: 'Allow storefront login by phone OTP' })
  @IsOptional()
  @IsBoolean()
  readonly usePhoneLogin?: boolean;

  @ApiPropertyOptional({ description: 'Accept online (automatic) payments' })
  @IsOptional()
  @IsBoolean()
  readonly useAutomaticPayment?: boolean;

  @ApiPropertyOptional({ description: 'Show the "buy in one click" form' })
  @IsOptional()
  @IsBoolean()
  readonly useOneClickPurchase?: boolean;

  @ApiPropertyOptional({ description: 'Show the promo code field at checkout' })
  @IsOptional()
  @IsBoolean()
  readonly useCoupons?: boolean;

  @ApiPropertyOptional({
    description:
      'AI checks new reviews: clearly acceptable ones are published automatically, the rest wait for an admin with the AI verdict attached',
  })
  @IsOptional()
  @IsBoolean()
  readonly useAiReviewModeration?: boolean;

  @ApiPropertyOptional({
    type: UpdateColorSchemeDto,
    description:
      'Partial palette: only the sent tokens change, `null` resets a token.',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateColorSchemeDto)
  readonly colorScheme?: UpdateColorSchemeDto;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: IMAGE_MAX_LENGTH,
    description:
      'Shop logo: http(s) URL or base64 image data URI (uploaded to Cloudinary). `null` removes the logo, omitting the field leaves it unchanged.',
    example: 'https://cdn.example.com/logo.png',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(IMAGE_MAX_LENGTH)
  @Validate(ImageSourceConstraint)
  readonly logo?: string | null;
}
