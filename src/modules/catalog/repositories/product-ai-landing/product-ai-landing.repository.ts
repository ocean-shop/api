import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductAiLandingStatus } from '../../entities/enums/product-ai-landing.enum';
import { ProductAiLanding } from '../../entities/product-ai-landing.entity';
import type { ProductAiLandingResultUpdate } from '../../models/product-ai-landing.models';

@Injectable()
export class ProductAiLandingRepository {
  constructor(
    @InjectRepository(ProductAiLanding)
    private readonly repository: Repository<ProductAiLanding>,
  ) {}

  async findByProductId(productId: string): Promise<ProductAiLanding | null> {
    return this.repository.findOne({ where: { productId } });
  }

  /**
   * Marks a new generation request. The previous content is kept, so the
   * storefront keeps showing the last landing until the new one is ready.
   */
  async upsertPending(
    productId: string,
    shopId: string,
    requestedAt: Date,
  ): Promise<void> {
    await this.repository.upsert(
      {
        productId,
        shopId,
        status: ProductAiLandingStatus.PENDING,
        errorCode: null,
        requestedAt,
      },
      ['productId'],
    );
  }

  /**
   * Writes a generation result only when it belongs to the latest request;
   * false when a newer request replaced it (or the product was deleted).
   */
  async applyResult(
    productId: string,
    requestedAt: Date,
    update: ProductAiLandingResultUpdate,
  ): Promise<boolean> {
    const result = await this.repository.update(
      { productId, requestedAt },
      update,
    );

    return (result.affected ?? 0) > 0;
  }
}
