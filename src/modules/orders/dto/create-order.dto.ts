import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  OrderPaymentMethod,
  OrderShippingMethod,
} from '../entities/enums/order.enum';
import { QuoteOrderDto } from './quote-order.dto';

/**
 * Amounts, unit prices, the user and the statuses are not accepted from the
 * client: the server prices the cart, takes the user from the access token
 * and starts every order as pending / unpaid.
 */
export class CreateOrderDto extends QuoteOrderDto {
  @ApiProperty({ maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  readonly shippingNumber: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  readonly firstName?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  readonly lastName?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  readonly middleName?: string;

  @ApiPropertyOptional({ example: 'customer@example.com', maxLength: 255 })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  readonly email?: string;

  @ApiProperty({ enum: OrderPaymentMethod })
  @IsEnum(OrderPaymentMethod)
  readonly paymentMethod: OrderPaymentMethod;

  @ApiProperty({ enum: OrderShippingMethod })
  @IsEnum(OrderShippingMethod)
  readonly shippingMethod: OrderShippingMethod;
}
