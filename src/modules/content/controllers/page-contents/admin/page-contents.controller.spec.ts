import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import type { AuthenticatedRequest } from '../../../../user/models/auth-request.models';
import { PageContentsService } from '../../../services/page-contents/admin/page-contents.service';
import { PageContentsController } from './page-contents.controller';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';
const USER_ID = '3a1c6f3e-2b7d-4a55-9a3e-5d1f0b8c9e21';

const request = { user: { sub: USER_ID } } as AuthenticatedRequest;

describe('PageContentsController', () => {
  let controller: PageContentsController;
  let pageContentsService: PageContentsService;

  beforeEach(async () => {
    const pageContentsServiceMock = {
      listPageContents: jest.fn(),
      getPageContent: jest.fn(),
      saveDraft: jest.fn(),
      publishPageContent: jest.fn(),
      discardDraft: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PageContentsController],
      providers: [
        { provide: PageContentsService, useValue: pageContentsServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<PageContentsController>(PageContentsController);
    pageContentsService = module.get<PageContentsService>(PageContentsService);
  });

  it('should list page contents', async () => {
    const response = [{ key: 'faq' }] as any;
    jest
      .mocked(pageContentsService.listPageContents)
      .mockResolvedValue(response);

    await expect(controller.listPageContents(SHOP_ID)).resolves.toBe(response);
    expect(pageContentsService.listPageContents).toHaveBeenCalledWith(SHOP_ID);
  });

  it('should get a page content', async () => {
    const response = { key: 'faq' } as any;
    jest.mocked(pageContentsService.getPageContent).mockResolvedValue(response);

    await expect(controller.getPageContent(SHOP_ID, 'faq')).resolves.toBe(
      response,
    );
    expect(pageContentsService.getPageContent).toHaveBeenCalledWith(
      SHOP_ID,
      'faq',
    );
  });

  it('should save a draft as the current admin', async () => {
    const response = { key: 'faq' } as any;
    const content = { title: 'FAQ' };
    jest.mocked(pageContentsService.saveDraft).mockResolvedValue(response);

    await expect(
      controller.saveDraft(SHOP_ID, 'faq', { content }, request),
    ).resolves.toBe(response);
    expect(pageContentsService.saveDraft).toHaveBeenCalledWith(
      SHOP_ID,
      'faq',
      content,
      USER_ID,
    );
  });

  it('should publish as the current admin', async () => {
    const response = { key: 'faq' } as any;
    jest
      .mocked(pageContentsService.publishPageContent)
      .mockResolvedValue(response);

    await expect(
      controller.publishPageContent(SHOP_ID, 'faq', {} as AuthenticatedRequest),
    ).resolves.toBe(response);
    expect(pageContentsService.publishPageContent).toHaveBeenCalledWith(
      SHOP_ID,
      'faq',
      null,
    );
  });

  it('should discard a draft', async () => {
    const response = { key: 'faq' } as any;
    jest.mocked(pageContentsService.discardDraft).mockResolvedValue(response);

    await expect(controller.discardDraft(SHOP_ID, 'faq')).resolves.toBe(
      response,
    );
    expect(pageContentsService.discardDraft).toHaveBeenCalledWith(
      SHOP_ID,
      'faq',
    );
  });
});
