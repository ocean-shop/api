import { Transform, Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  COUPON_AMOUNT_MAX,
  COUPON_CODE_MAX_LENGTH,
  COUPON_CODE_REGEX,
  COUPON_USAGE_LIMIT_MAX,
} from '../../constants/coupon.constants';
import { CouponType } from '../../entities/enums/coupon.enum';
import { toCouponCode } from './create-coupon.dto';

const MONEY_MIN = 0.01;

/** Every field optional; `null` clears a nullable limit or date. */
export class UpdateCouponDto {
  @ApiPropertyOptional({
    example: 'SUMMER10',
    maxLength: COUPON_CODE_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(toCouponCode)
  @IsString()
  @Matches(COUPON_CODE_REGEX)
  readonly code?: string;

  @ApiPropertyOptional({ enum: CouponType })
  @IsOptional()
  @IsEnum(CouponType)
  readonly type?: CouponType;

  @ApiPropertyOptional({ type: Number, minimum: MONEY_MIN })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MONEY_MIN)
  @Max(COUPON_AMOUNT_MAX)
  readonly value?: number;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(COUPON_AMOUNT_MAX)
  readonly minOrderAmount?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: MONEY_MIN })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MONEY_MIN)
  @Max(COUPON_AMOUNT_MAX)
  readonly maxDiscountAmount?: number | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  readonly startsAt?: Date | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  readonly endsAt?: Date | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(COUPON_USAGE_LIMIT_MAX)
  readonly usageLimit?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(COUPON_USAGE_LIMIT_MAX)
  readonly usageLimitPerCustomer?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  readonly excludeSaleItems?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  readonly isActive?: boolean;
}
