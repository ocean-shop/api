import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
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
import { normalizeCouponCode } from '../../helpers/coupon/coupon.helpers';

/** Trims and upper-cases a code before it is validated. */
export const toCouponCode = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? normalizeCouponCode(value) : value;

/** Smallest money step, NUMERIC(10,2). */
const MONEY_MIN = 0.01;

export class CreateCouponDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  readonly shopId: string;

  @ApiProperty({
    example: 'SUMMER10',
    maxLength: COUPON_CODE_MAX_LENGTH,
    description: 'Letters, digits, `-` and `_`; stored upper-cased',
  })
  @Transform(toCouponCode)
  @IsString()
  @Matches(COUPON_CODE_REGEX)
  readonly code: string;

  @ApiProperty({ enum: CouponType })
  @IsEnum(CouponType)
  readonly type: CouponType;

  @ApiProperty({
    type: Number,
    minimum: MONEY_MIN,
    description: 'Percent (up to 100) for `percentage`, hryvnias for `fixed`',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(MONEY_MIN)
  @Max(COUPON_AMOUNT_MAX)
  readonly value: number;

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(COUPON_AMOUNT_MAX)
  readonly minOrderAmount?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: MONEY_MIN,
    description: 'Cap for a `percentage` discount',
  })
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

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    description: 'Per user, or per phone number for guests',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(COUPON_USAGE_LIMIT_MAX)
  readonly usageLimitPerCustomer?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  readonly excludeSaleItems?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  readonly isActive?: boolean;
}
