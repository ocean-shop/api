import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { COUPON_CODE_MAX_LENGTH } from '../constants/coupon.constants';
import { ORDER_ITEMS_MAX } from '../constants/order.constants';
import {
  UKRAINIAN_PHONE_REGEX,
  VALIDATION_MESSAGES,
} from '../../user/constants/phone.constants';
import { CreateOrderItemDto } from './create-order-item.dto';

/** A cart to price, optionally with a promo code. */
export class QuoteOrderDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  readonly shopId: string;

  @ApiProperty({ type: () => [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ORDER_ITEMS_MAX)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  readonly items: CreateOrderItemDto[];

  @ApiPropertyOptional({ maxLength: COUPON_CODE_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(COUPON_CODE_MAX_LENGTH)
  readonly couponCode?: string;

  @ApiPropertyOptional({
    example: '+380991234567',
    description: 'Lets a guest use a coupon limited per customer',
  })
  @IsOptional()
  @IsString()
  @Matches(UKRAINIAN_PHONE_REGEX, {
    message: VALIDATION_MESSAGES.PHONE,
  })
  readonly phoneNumber?: string;
}
