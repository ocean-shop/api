import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContentModule } from '../content/content.module';
import { JwtAuthGuard } from '../user/guards/jwt-auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../user/guards/optional-jwt-auth/optional-jwt-auth.guard';
import { RolesGuard } from '../user/guards/roles/roles.guard';
import { Product } from '../catalog/entities/product.entity';
import { CouponsController } from './controllers/coupons/admin/coupons.controller';
import { OrdersController } from './controllers/orders/admin/orders.controller';
import { OrdersClientController } from './controllers/orders/client/orders-client.controller';
import { QuickOrdersController } from './controllers/quick-orders/admin/quick-orders.controller';
import { QuickOrdersClientController } from './controllers/quick-orders/client/quick-orders-client.controller';
import { Coupon } from './entities/coupon.entity';
import { Order } from './entities/order.entity';
import { OrderProduct } from './entities/order-product.entity';
import { QuickOrder } from './entities/quick-order.entity';
import { CouponRepository } from './repositories/coupon/admin/coupon.repository';
import { CouponClientRepository } from './repositories/coupon/client/coupon-client.repository';
import { OrderRepository } from './repositories/order/admin/order.repository';
import { OrderClientRepository } from './repositories/order/client/order-client.repository';
import { QuickOrderRepository } from './repositories/quick-order/admin/quick-order.repository';
import { QuickOrderClientRepository } from './repositories/quick-order/client/quick-order-client.repository';
import { CheckoutService } from './services/checkout/checkout.service';
import { CouponsService } from './services/coupons/admin/coupons.service';
import { OrderEmailService } from './services/email/order-email.service';
import { OrdersService } from './services/orders/admin/orders.service';
import { OrdersClientService } from './services/orders/client/orders-client.service';
import { QuickOrdersService } from './services/quick-orders/admin/quick-orders.service';
import { QuickOrdersClientService } from './services/quick-orders/client/quick-orders-client.service';

@Module({
  imports: [
    ContentModule,
    TypeOrmModule.forFeature([
      Order,
      OrderProduct,
      QuickOrder,
      Coupon,
      Product,
    ]),
  ],
  controllers: [
    OrdersController,
    OrdersClientController,
    QuickOrdersController,
    QuickOrdersClientController,
    CouponsController,
  ],
  providers: [
    OrdersService,
    OrdersClientService,
    QuickOrdersService,
    QuickOrdersClientService,
    CheckoutService,
    CouponsService,
    OrderEmailService,
    OrderRepository,
    OrderClientRepository,
    QuickOrderRepository,
    QuickOrderClientRepository,
    CouponRepository,
    CouponClientRepository,
    JwtAuthGuard,
    OptionalJwtAuthGuard,
    RolesGuard,
  ],
})
export class OrdersModule {}
