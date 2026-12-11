import { Test, TestingModule } from '@nestjs/testing';
import { PageContentsClientService } from '../../../services/page-contents/client/page-contents-client.service';
import { PageContentsClientController } from './page-contents-client.controller';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';

describe('PageContentsClientController', () => {
  let controller: PageContentsClientController;
  let pageContentsClientService: PageContentsClientService;

  beforeEach(async () => {
    const pageContentsClientServiceMock = {
      getPageContents: jest.fn(),
      getPageContent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PageContentsClientController],
      providers: [
        {
          provide: PageContentsClientService,
          useValue: pageContentsClientServiceMock,
        },
      ],
    }).compile();

    controller = module.get<PageContentsClientController>(
      PageContentsClientController,
    );
    pageContentsClientService = module.get<PageContentsClientService>(
      PageContentsClientService,
    );
  });

  it('should get several pages', async () => {
    const response = { site: {} };
    jest
      .mocked(pageContentsClientService.getPageContents)
      .mockResolvedValue(response);

    await expect(
      controller.getPageContents(SHOP_ID, { keys: ['site'] }),
    ).resolves.toBe(response);
    expect(pageContentsClientService.getPageContents).toHaveBeenCalledWith(
      SHOP_ID,
      ['site'],
    );
  });

  it('should get one page', async () => {
    const response = { title: 'FAQ' };
    jest
      .mocked(pageContentsClientService.getPageContent)
      .mockResolvedValue(response);

    await expect(controller.getPageContent(SHOP_ID, 'faq')).resolves.toBe(
      response,
    );
    expect(pageContentsClientService.getPageContent).toHaveBeenCalledWith(
      SHOP_ID,
      'faq',
    );
  });
});
