import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { ORDER_ITEM_QUANTITY_MAX } from '../constants/order.constants';

/** A cart line. The price is not sent: the server reads it from the catalog. */
export class CreateOrderItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  readonly productId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required for variable products',
  })
  @IsOptional()
  @IsUUID()
  readonly variationId?: string;

  @ApiProperty({ type: Number, minimum: 1, maximum: ORDER_ITEM_QUANTITY_MAX })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ORDER_ITEM_QUANTITY_MAX)
  readonly quantity: number;
}
