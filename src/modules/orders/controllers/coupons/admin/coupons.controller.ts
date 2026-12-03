import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../../user/decorators/roles/roles.decorator';
import { ADMIN_ROLES } from '../../../../user/constants/role.constants';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import { CreateCouponDto } from '../../../dto/coupons/create-coupon.dto';
import { ListCouponsQueryDto } from '../../../dto/coupons/list-coupons-query.dto';
import { UpdateCouponDto } from '../../../dto/coupons/update-coupon.dto';
import { CouponsService } from '../../../services/coupons/admin/coupons.service';

@Controller('coupons')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Coupons')
@ApiBearerAuth('access-token')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'List promo codes of a shop' })
  @ApiQuery({ name: 'shopId', required: true, type: String, format: 'uuid' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listCoupons(@Query() query: ListCouponsQueryDto) {
    return this.couponsService.listCoupons(query);
  }

  @Get(':id')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'Get promo code by id' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  async getCouponById(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponsService.getCouponById(id);
  }

  @Post()
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'Create promo code' })
  @ApiBody({ type: CreateCouponDto })
  async createCoupon(@Body() dto: CreateCouponDto) {
    return this.couponsService.createCoupon(dto);
  }

  @Patch(':id')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({ summary: 'Update promo code' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdateCouponDto })
  async updateCoupon(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCouponDto,
  ) {
    return this.couponsService.updateCoupon(id, dto);
  }

  @Delete(':id')
  @Roles(...ADMIN_ROLES)
  @ApiOperation({
    summary: 'Delete promo code (only if no order has used it)',
  })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  async removeCoupon(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponsService.removeCoupon(id);
  }
}
