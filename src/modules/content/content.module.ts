import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../user/guards/roles/roles.guard';
import { ContentSchemasController } from './controllers/content-schemas/content-schemas.controller';
import { PageContentsController } from './controllers/page-contents/admin/page-contents.controller';
import { PageContentsClientController } from './controllers/page-contents/client/page-contents-client.controller';
import { PageContent } from './entities/page-content.entity';
import { PageContentRepository } from './repositories/page-content/page-content.repository';
import { PageContentsService } from './services/page-contents/admin/page-contents.service';
import { PageContentsClientService } from './services/page-contents/client/page-contents-client.service';

/** Editable storefront copy: page schemas, drafts and published content. */
@Module({
  imports: [TypeOrmModule.forFeature([PageContent])],
  controllers: [
    ContentSchemasController,
    PageContentsController,
    PageContentsClientController,
  ],
  providers: [
    PageContentsService,
    PageContentsClientService,
    PageContentRepository,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class ContentModule {}
