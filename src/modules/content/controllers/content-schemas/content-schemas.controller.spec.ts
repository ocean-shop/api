import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../user/guards/roles/roles.guard';
import { PageContentsService } from '../../services/page-contents/admin/page-contents.service';
import { ContentSchemasController } from './content-schemas.controller';

describe('ContentSchemasController', () => {
  let controller: ContentSchemasController;
  let pageContentsService: PageContentsService;

  beforeEach(async () => {
    const pageContentsServiceMock = { listSchemas: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContentSchemasController],
      providers: [
        { provide: PageContentsService, useValue: pageContentsServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<ContentSchemasController>(ContentSchemasController);
    pageContentsService = module.get<PageContentsService>(PageContentsService);
  });

  it('should list schemas', () => {
    const response = [{ key: 'faq' }] as any;
    jest.mocked(pageContentsService.listSchemas).mockReturnValue(response);

    expect(controller.listSchemas()).toBe(response);
    expect(pageContentsService.listSchemas).toHaveBeenCalled();
  });
});
