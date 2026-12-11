import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PageContent } from '../../entities/page-content.entity';
import { PageContentRepository } from './page-content.repository';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';
const USER_ID = '3a1c6f3e-2b7d-4a55-9a3e-5d1f0b8c9e21';

describe('PageContentRepository', () => {
  let repository: PageContentRepository;
  let typeOrmRepository: Repository<PageContent>;

  beforeEach(async () => {
    const typeOrmRepositoryMock = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn((value: unknown) => value),
      save: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PageContentRepository,
        {
          provide: getRepositoryToken(PageContent),
          useValue: typeOrmRepositoryMock,
        },
      ],
    }).compile();

    repository = module.get<PageContentRepository>(PageContentRepository);
    typeOrmRepository = module.get(getRepositoryToken(PageContent));
  });

  it('should find a page by shop and key', async () => {
    const row = { id: '1' } as PageContent;
    jest.mocked(typeOrmRepository.findOne).mockResolvedValue(row);

    const result = await repository.findByShopIdAndKey(SHOP_ID, 'faq');

    expect(result).toBe(row);
    expect(typeOrmRepository.findOne).toHaveBeenCalledWith({
      where: { shopId: SHOP_ID, pageKey: 'faq' },
    });
  });

  it('should list a shop pages ordered by key', async () => {
    const rows = [{ id: '1' }] as PageContent[];
    jest.mocked(typeOrmRepository.find).mockResolvedValue(rows);

    const result = await repository.findAllByShopId(SHOP_ID);

    expect(result).toBe(rows);
    expect(typeOrmRepository.find).toHaveBeenCalledWith({
      where: { shopId: SHOP_ID },
      order: { pageKey: 'ASC' },
    });
  });

  it('should create an unpublished draft row', async () => {
    const saved = { id: '1' } as PageContent;
    jest.mocked(typeOrmRepository.save).mockResolvedValue(saved);

    const result = await repository.create(
      SHOP_ID,
      'faq',
      { title: 'FAQ' },
      USER_ID,
    );

    expect(result).toBe(saved);
    expect(typeOrmRepository.save).toHaveBeenCalledWith({
      shopId: SHOP_ID,
      pageKey: 'faq',
      draft: { title: 'FAQ' },
      published: null,
      publishedAt: null,
      updatedBy: USER_ID,
    });
  });

  it('should save a row', async () => {
    const row = { id: '1' } as PageContent;
    jest.mocked(typeOrmRepository.save).mockResolvedValue(row);

    await expect(repository.save(row)).resolves.toBe(row);
    expect(typeOrmRepository.save).toHaveBeenCalledWith(row);
  });

  it('should remove a row', async () => {
    const row = { id: '1' } as PageContent;

    await repository.remove(row);

    expect(typeOrmRepository.remove).toHaveBeenCalledWith(row);
  });
});
