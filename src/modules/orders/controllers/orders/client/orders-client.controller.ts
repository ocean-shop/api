import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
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
import { ALL_ROLES } from '../../../../user/constants/role.constants';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../../../user/guards/optional-jwt-auth/optional-jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import type { AuthenticatedRequest } from '../../../../user/models/auth-request.models';
import { CreateOrderDto } from '../../../dto/create-order.dto';
import { ListOrdersQueryDto } from '../../../dto/list-orders-query.dto';
import { QuoteOrderDto } from '../../../dto/quote-order.dto';
import { OrdersClientService } from '../../../services/orders/client/orders-client.service';

@Controller('orders-client')
@ApiTags('Orders')
export class OrdersClientController {
  constructor(private readonly ordersClientService: OrdersClientService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Create order (guest or logged in). Amounts are calculated by the server',
  })
  @ApiBody({ type: CreateOrderDto })
  async createOrder(
    @Body() dto: CreateOrderDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersClientService.createOrder(dto, request.user);
  }

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Price a cart and check a promo code without placing an order (guest or logged in)',
  })
  @ApiBody({ type: QuoteOrderDto })
  async quoteOrder(
    @Body() dto: QuoteOrderDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersClientService.quoteOrder(dto, request.user);
  }

  @Get('by-user/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List orders by user id' })
  @ApiParam({ name: 'userId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'shopId', required: true, type: String, format: 'uuid' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async listOrdersByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: ListOrdersQueryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersClientService.listOrdersByUser(
      userId,
      query,
      request.user,
    );
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get order by id' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  async getOrderById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersClientService.getOrderById(id, request.user);
  }
}
