import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import { CouponType } from '../../../entities/enums/coupon.enum';
import { CouponsService } from '../../../services/coupons/admin/coupons.service';
import { CouponsController } from './coupons.controller';

describe('CouponsController', () => {
  let controller: CouponsController;
  let couponsService: CouponsService;

  beforeEach(async () => {
    const couponsServiceMock = {
      listCoupons: jest.fn(),
      getCouponById: jest.fn(),
      createCoupon: jest.fn(),
      updateCoupon: jest.fn(),
      removeCoupon: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CouponsController],
      providers: [{ provide: CouponsService, useValue: couponsServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<CouponsController>(CouponsController);
    couponsService = module.get<CouponsService>(CouponsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list coupons', async () => {
    const query = { shopId: 'shop-id', page: 1, limit: 20 };
    const expected = { items: [], total: 0, page: 1, limit: 20, totalPages: 0 };
    jest.mocked(couponsService.listCoupons).mockResolvedValue(expected);

    const result = await controller.listCoupons(query);

    expect(couponsService.listCoupons).toHaveBeenCalledWith(query);
    expect(result).toEqual(expected);
  });

  it('should get coupon by id', async () => {
    const coupon = { id: 'c1' } as any;
    jest.mocked(couponsService.getCouponById).mockResolvedValue(coupon);

    const result = await controller.getCouponById('c1');

    expect(couponsService.getCouponById).toHaveBeenCalledWith('c1');
    expect(result).toEqual(coupon);
  });

  it('should create coupon', async () => {
    const dto = {
      shopId: 'shop-id',
      code: 'SUMMER10',
      type: CouponType.PERCENTAGE,
      value: 10,
    };
    const coupon = { id: 'c1' } as any;
    jest.mocked(couponsService.createCoupon).mockResolvedValue(coupon);

    const result = await controller.createCoupon(dto);

    expect(couponsService.createCoupon).toHaveBeenCalledWith(dto);
    expect(result).toEqual(coupon);
  });

  it('should update coupon', async () => {
    const dto = { isActive: false };
    const coupon = { id: 'c1', isActive: false } as any;
    jest.mocked(couponsService.updateCoupon).mockResolvedValue(coupon);

    const result = await controller.updateCoupon('c1', dto);

    expect(couponsService.updateCoupon).toHaveBeenCalledWith('c1', dto);
    expect(result).toEqual(coupon);
  });

  it('should remove coupon', async () => {
    const expected = { message: 'Промокод успішно видалено' };
    jest.mocked(couponsService.removeCoupon).mockResolvedValue(expected);

    const result = await controller.removeCoupon('c1');

    expect(couponsService.removeCoupon).toHaveBeenCalledWith('c1');
    expect(result).toEqual(expected);
  });
});
