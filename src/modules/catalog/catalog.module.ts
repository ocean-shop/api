import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesController } from './controllers/categories/admin/categories.controller';
import { ProductsController } from './controllers/products/admin/products.controller';
import { ShopsController } from './controllers/shops/shops.controller';
import { TagsController } from './controllers/tags/tags.controller';
import { AttributesController } from './controllers/attributes/attributes.controller';
import { ImagesController } from './controllers/images/images.controller';
import { Attribute } from './entities/attribute.entity';
import { Category } from './entities/category.entity';
import { ProductImage } from './entities/product-image.entity';
import { Product } from './entities/product.entity';
import { Shop } from './entities/shop.entity';
import { Tag } from './entities/tag.entity';
import { ProductVariation } from './entities/product-variation.entity';
import { VariationAttribute } from './entities/variation-attribute.entity';
import { VariationImage } from './entities/variation-image.entity';
import { AttributeRepository } from './repositories/attribute/attribute.repository';
import { CategoryRepository } from './repositories/category/admin/category.repository';
import { CategoryClientRepository } from './repositories/category/client/category-client.repository';
import { ProductRepository } from './repositories/product/admin/product.repository';
import { ProductClientRepository } from './repositories/product/client/product-client.repository';
import { ProductVariationRepository } from './repositories/product-variation/product-variation.repository';
import { ShopRepository } from './repositories/shop/shop.repository';
import { TagRepository } from './repositories/tag/tag.repository';
import { JwtAuthGuard } from '../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../user/guards/roles/roles.guard';
import { CategoriesService } from './services/categories/admin/categories.service';
import { CategoriesClientService } from './services/categories/client/categories-client.service';
import { ProductImagesCloudinaryService } from './services/cloudinary/product-images-cloudinary.service';
import { ProductsService } from './services/products/admin/products.service';
import { ProductsClientService } from './services/products/client/products-client.service';
import { ShopsService } from './services/shops/shops.service';
import { TagsService } from './services/tags/tags.service';
import { AttributesService } from './services/attributes/attributes.service';
import { ImagesService } from './services/images/images.service';
import { ProductsClientController } from './controllers/products/client/products-client.controller';
import { CategoriesClientController } from './controllers/categories/client/categories-client.controller';
import { FavoritesClientController } from './controllers/favorites/client/favorites-client.controller';
import { UserFavoriteProduct } from './entities/user-favorite-product.entity';
import { FavoriteProductRepository } from './repositories/favorite-product/favorite-product.repository';
import { FavoritesClientService } from './services/favorites/client/favorites-client.service';
import { ProductRelated } from './entities/product-related.entity';
import { RelatedProductRepository } from './repositories/related-product/related-product.repository';
import { RelatedProductsService } from './services/related-products/admin/related-products.service';
import { RelatedProductsClientService } from './services/related-products/client/related-products-client.service';
import { RelatedProductsController } from './controllers/related-products/admin/related-products.controller';
import { RelatedProductsClientController } from './controllers/related-products/client/related-products-client.controller';
import { OrderProduct } from '../orders/entities/order-product.entity';
import { ProductReview } from './entities/product-review.entity';
import { ProductEmbedding } from './entities/product-embedding.entity';
import { ProductReviewRepository } from './repositories/product-review/admin/product-review.repository';
import { ProductReviewClientRepository } from './repositories/product-review/client/product-review-client.repository';
import { ProductReviewsService } from './services/product-reviews/admin/product-reviews.service';
import { ProductReviewsClientService } from './services/product-reviews/client/product-reviews-client.service';
import { ProductReviewsController } from './controllers/product-reviews/admin/product-reviews.controller';
import { ProductReviewsClientController } from './controllers/product-reviews/client/product-reviews-client.controller';
import { ReviewModerationService } from './services/review-moderation/review-moderation.service';
import { ReviewModerationProcessor } from './processors/review-moderation/review-moderation.processor';
import { ProductAiLanding } from './entities/product-ai-landing.entity';
import { ProductAiLandingRepository } from './repositories/product-ai-landing/product-ai-landing.repository';
import { ProductAiLandingService } from './services/product-ai-landing/product-ai-landing.service';
import { ProductAiLandingProcessor } from './processors/product-ai-landing/product-ai-landing.processor';
import { isEmailQueueEnabled } from '../../core/queue/helpers/queue/queue.helpers';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Shop,
      Category,
      Tag,
      Attribute,
      Product,
      ProductImage,
      ProductVariation,
      VariationAttribute,
      VariationImage,
      UserFavoriteProduct,
      ProductRelated,
      ProductReview,
      ProductEmbedding,
      ProductAiLanding,
      OrderProduct,
    ]),
    SettingsModule,
  ],
  controllers: [
    ShopsController,
    CategoriesController,
    CategoriesClientController,
    TagsController,
    AttributesController,
    ProductsController,
    ProductsClientController,
    ImagesController,
    FavoritesClientController,
    RelatedProductsController,
    RelatedProductsClientController,
    ProductReviewsController,
    ProductReviewsClientController,
  ],
  providers: [
    ShopsService,
    CategoriesService,
    CategoriesClientService,
    TagsService,
    AttributesService,
    ProductsService,
    ProductsClientService,
    ImagesService,
    ProductImagesCloudinaryService,
    FavoritesClientService,
    RelatedProductsService,
    RelatedProductsClientService,
    ProductReviewsService,
    ProductReviewsClientService,
    ReviewModerationService,
    ProductAiLandingService,
    ShopRepository,
    CategoryRepository,
    CategoryClientRepository,
    TagRepository,
    AttributeRepository,
    ProductRepository,
    ProductClientRepository,
    ProductVariationRepository,
    FavoriteProductRepository,
    RelatedProductRepository,
    ProductReviewRepository,
    ProductReviewClientRepository,
    ProductAiLandingRepository,
    JwtAuthGuard,
    RolesGuard,
    // The processors only run when the BullMQ queue is enabled.
    ...(isEmailQueueEnabled()
      ? [ReviewModerationProcessor, ProductAiLandingProcessor]
      : []),
  ],
  exports: [FavoriteProductRepository],
})
export class CatalogModule {}
