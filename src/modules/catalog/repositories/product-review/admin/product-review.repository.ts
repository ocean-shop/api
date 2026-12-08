import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { PaginatedResult } from '../../../../../core/response/models/response.models';
import { PRODUCT_REVIEW_MESSAGES } from '../../../constants/product-review-messages.constants';
import { PRODUCT_REVIEW_PRODUCT_SELECT } from '../../../constants/product-review.constants';
import { ProductReviewStatus } from '../../../entities/enums/product-review.enum';
import { ProductReview } from '../../../entities/product-review.entity';
import { ProductReviewFilters } from '../../../models/product-review.models';
import { ReviewModerationUpdate } from '../../../models/review-moderation.models';

@Injectable()
export class ProductReviewRepository {
  constructor(
    @InjectRepository(ProductReview)
    private readonly repository: Repository<ProductReview>,
  ) {}

  async findAllPaginated(
    filters: ProductReviewFilters,
    skip: number,
    take: number,
  ): Promise<PaginatedResult<ProductReview>> {
    const direction = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const query = this.repository
      .createQueryBuilder('review')
      .leftJoin('review.product', 'product')
      .addSelect(
        Object.keys(PRODUCT_REVIEW_PRODUCT_SELECT).map(
          (field) => `product.${field}`,
        ),
      )
      .where('review.shopId = :shopId', { shopId: filters.shopId })
      .orderBy('review.createdAt', direction)
      .addOrderBy('review.id', direction)
      .skip(skip)
      .take(take);

    if (filters.productId) {
      query.andWhere('review.productId = :productId', {
        productId: filters.productId,
      });
    }

    if (filters.status) {
      query.andWhere('review.status = :status', { status: filters.status });
    }

    if (filters.rating) {
      query.andWhere('review.rating = :rating', { rating: filters.rating });
    }

    const [items, total] = await query.getManyAndCount();

    return { items, total };
  }

  async findById(id: string): Promise<ProductReview> {
    const review = await this.repository.findOne({ where: { id } });

    if (!review) {
      throw new NotFoundException(PRODUCT_REVIEW_MESSAGES.NOT_FOUND);
    }

    return review;
  }

  async save(review: ProductReview): Promise<ProductReview> {
    return this.repository.save(review);
  }

  /** A review still waiting for its first AI moderation, or null. */
  async findPendingUnmoderatedById(id: string): Promise<ProductReview | null> {
    return this.repository.findOne({
      where: {
        id,
        status: ProductReviewStatus.PENDING,
        aiModeratedAt: IsNull(),
      },
    });
  }

  /**
   * Writes the moderation result only while the review is still pending, so
   * a decision an admin made in the meantime is never overwritten.
   * Returns false when nothing was updated.
   */
  async applyModeration(
    id: string,
    update: ReviewModerationUpdate,
  ): Promise<boolean> {
    const result = await this.repository.update(
      { id, status: ProductReviewStatus.PENDING },
      update,
    );

    return (result.affected ?? 0) > 0;
  }
}
