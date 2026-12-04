import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { POSTGRES_ERROR_CODES } from '../../../../../core/db/constants/postgres-error.constants';
import { matchesQueryFailedError } from '../../../../../core/db/helpers/query-failed-error/query-failed-error.helpers';
import {
  resolvePagination,
  toListResponse,
} from '../../../../../core/response/helpers/list-response/list-response.helpers';
import { MessageResponse } from '../../../../../core/response/models/response.models';
import {
  COUPON_DUPLICATE_CODE_CONSTRAINTS,
  COUPON_SHOP_FK_CONSTRAINT,
} from '../../../constants/coupon-constraint.constants';
import { COUPON_MESSAGES } from '../../../constants/coupon-messages.constants';
import { COUPON_PERCENTAGE_MAX } from '../../../constants/coupon.constants';
import { CreateCouponDto } from '../../../dto/coupons/create-coupon.dto';
import { ListCouponsQueryDto } from '../../../dto/coupons/list-coupons-query.dto';
import { UpdateCouponDto } from '../../../dto/coupons/update-coupon.dto';
import { Coupon } from '../../../entities/coupon.entity';
import { CouponType } from '../../../entities/enums/coupon.enum';
import { CouponListResponse } from '../../../models/coupon.models';
import { CouponRepository } from '../../../repositories/coupon/admin/coupon.repository';

const toOptionalAmount = (value: number | null | undefined): string | null =>
  value === null || value === undefined ? null : String(value);

@Injectable()
export class CouponsService {
  constructor(private readonly couponRepository: CouponRepository) {}

  async listCoupons(query: ListCouponsQueryDto): Promise<CouponListResponse> {
    const { page, limit, skip } = resolvePagination(query);
    const { items, total } = await this.couponRepository.findAllPaginated(
      {
        shopId: query.shopId,
        ...(query.search ? { search: query.search } : {}),
        ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      },
      skip,
      limit,
    );

    return toListResponse(items, total, page, limit);
  }

  async getCouponById(id: string): Promise<Coupon> {
    return this.couponRepository.findById(id);
  }

  async createCoupon(dto: CreateCouponDto): Promise<Coupon> {
    const coupon = this.couponRepository.create({
      shopId: dto.shopId,
      code: dto.code,
      type: dto.type,
      value: String(dto.value),
      minOrderAmount: toOptionalAmount(dto.minOrderAmount),
      maxDiscountAmount: toOptionalAmount(dto.maxDiscountAmount),
      startsAt: dto.startsAt ?? null,
      endsAt: dto.endsAt ?? null,
      usageLimit: dto.usageLimit ?? null,
      usageLimitPerCustomer: dto.usageLimitPerCustomer ?? null,
      excludeSaleItems: dto.excludeSaleItems ?? true,
      isActive: dto.isActive ?? true,
    });

    return this.saveCoupon(coupon);
  }

  /**
   * Orders keep their own discount amount and code snapshot, so editing a
   * used coupon only affects orders placed afterwards.
   */
  async updateCoupon(id: string, dto: UpdateCouponDto): Promise<Coupon> {
    const coupon = await this.couponRepository.findById(id);

    this.applyUpdate(coupon, dto);

    return this.saveCoupon(coupon);
  }

  /** A coupon seen in orders is kept for history; deactivate it instead. */
  async removeCoupon(id: string): Promise<MessageResponse> {
    const coupon = await this.couponRepository.findById(id);

    if (await this.couponRepository.existsInOrders(id)) {
      throw new ConflictException(COUPON_MESSAGES.IN_USE);
    }

    await this.couponRepository.remove(coupon);

    return { message: COUPON_MESSAGES.REMOVED };
  }

  private applyUpdate(coupon: Coupon, dto: UpdateCouponDto): void {
    if (dto.code !== undefined) {
      coupon.code = dto.code;
    }

    if (dto.type !== undefined) {
      coupon.type = dto.type;
    }

    if (dto.value !== undefined) {
      coupon.value = String(dto.value);
    }

    if (dto.minOrderAmount !== undefined) {
      coupon.minOrderAmount = toOptionalAmount(dto.minOrderAmount);
    }

    if (dto.maxDiscountAmount !== undefined) {
      coupon.maxDiscountAmount = toOptionalAmount(dto.maxDiscountAmount);
    }

    if (dto.startsAt !== undefined) {
      coupon.startsAt = dto.startsAt;
    }

    if (dto.endsAt !== undefined) {
      coupon.endsAt = dto.endsAt;
    }

    if (dto.usageLimit !== undefined) {
      coupon.usageLimit = dto.usageLimit;
    }

    if (dto.usageLimitPerCustomer !== undefined) {
      coupon.usageLimitPerCustomer = dto.usageLimitPerCustomer;
    }

    if (dto.excludeSaleItems !== undefined) {
      coupon.excludeSaleItems = dto.excludeSaleItems;
    }

    if (dto.isActive !== undefined) {
      coupon.isActive = dto.isActive;
    }
  }

  /** Validates the merged coupon: rules that span fields can't live in DTOs. */
  private async saveCoupon(coupon: Coupon): Promise<Coupon> {
    this.ensureValidRules(coupon);

    try {
      return await this.couponRepository.save(coupon);
    } catch (error) {
      return this.rethrowConstraintError(error);
    }
  }

  private ensureValidRules(coupon: Coupon): void {
    if (
      coupon.type === CouponType.PERCENTAGE &&
      Number(coupon.value) > COUPON_PERCENTAGE_MAX
    ) {
      throw new BadRequestException(COUPON_MESSAGES.PERCENTAGE_TOO_HIGH);
    }

    if (
      coupon.startsAt &&
      coupon.endsAt &&
      coupon.endsAt.getTime() <= coupon.startsAt.getTime()
    ) {
      throw new BadRequestException(COUPON_MESSAGES.INVALID_PERIOD);
    }
  }

  private rethrowConstraintError(error: unknown): never {
    if (
      matchesQueryFailedError(error, {
        code: POSTGRES_ERROR_CODES.UNIQUE_VIOLATION,
        constraintIn: COUPON_DUPLICATE_CODE_CONSTRAINTS,
      })
    ) {
      throw new BadRequestException(COUPON_MESSAGES.DUPLICATE_CODE);
    }

    if (
      matchesQueryFailedError(error, {
        code: POSTGRES_ERROR_CODES.FOREIGN_KEY_VIOLATION,
        constraint: COUPON_SHOP_FK_CONSTRAINT,
      })
    ) {
      throw new NotFoundException(COUPON_MESSAGES.SHOP_NOT_FOUND);
    }

    throw error;
  }
}
