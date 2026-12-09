import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../../../user/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../../../../user/guards/roles/roles.guard';
import { AiUsageService } from '../../../services/ai-usage/ai-usage.service';
import { AiUsageLogsController } from './ai-usage-logs.controller';

describe('AiUsageLogsController', () => {
  let controller: AiUsageLogsController;
  let aiUsageService: AiUsageService;

  const shopId = '98f21967-fce6-4ceb-af61-304913f593a7';

  beforeEach(async () => {
    const aiUsageServiceMock = { listAiUsageLogs: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiUsageLogsController],
      providers: [{ provide: AiUsageService, useValue: aiUsageServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn(() => true) })
      .compile();

    controller = module.get<AiUsageLogsController>(AiUsageLogsController);
    aiUsageService = module.get<AiUsageService>(AiUsageService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should list AI usage logs', async () => {
    const query = { shopId, page: 1, limit: 20 };
    const expected = { items: [], total: 0, page: 1, limit: 20, totalPages: 0 };
    jest.mocked(aiUsageService.listAiUsageLogs).mockResolvedValue(expected);

    const result = await controller.listAiUsageLogs(query);

    expect(aiUsageService.listAiUsageLogs).toHaveBeenCalledWith(query);
    expect(result).toEqual(expected);
  });
});
