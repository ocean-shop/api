import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CONTENT_PAGE_DEFAULTS } from '../../constants/content-defaults.constants';
import { PageContentsClientService } from '../page-contents/client/page-contents-client.service';
import { EmailContentsService } from './email-contents.service';

const SHOP_ID = '98f21967-fce6-4ceb-af61-304913f593a7';
const OTP_KEY = 'email-otp-code';

describe('EmailContentsService', () => {
  let service: EmailContentsService;
  let pageContentsClientService: { getPageContents: jest.Mock };

  beforeEach(async () => {
    pageContentsClientService = { getPageContents: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailContentsService,
        {
          provide: PageContentsClientService,
          useValue: pageContentsClientService,
        },
      ],
    }).compile();

    service = module.get<EmailContentsService>(EmailContentsService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should render the shop published copy with its site contacts', async () => {
    pageContentsClientService.getPageContents.mockResolvedValue({
      [OTP_KEY]: {
        subject: '{siteName}: код',
        title: 'Ваш код',
        text: 'Дійсний {expiresInMinutes} хв. Питання: {phone}',
      },
      site: { siteName: 'Shop', phone: '0 99' },
    });

    const result = await service.getEmailContent(SHOP_ID, OTP_KEY, {
      expiresInMinutes: 5,
    });

    expect(pageContentsClientService.getPageContents).toHaveBeenCalledWith(
      SHOP_ID,
      [OTP_KEY, 'site'],
    );
    expect(result).toEqual({
      subject: 'Shop: код',
      texts: {
        title: 'Ваш код',
        text: 'Дійсний 5 хв. Питання: <a href="tel:099" style="color:#00685f;">0 99</a>',
        note: '',
      },
    });
  });

  it('should let passed values win over the site contacts', async () => {
    pageContentsClientService.getPageContents.mockResolvedValue({
      [OTP_KEY]: { subject: '{siteName}', title: 'T', text: 'X' },
      site: { siteName: 'Shop' },
    });

    const result = await service.getEmailContent(SHOP_ID, OTP_KEY, {
      siteName: 'Override',
    });

    expect(result.subject).toBe('Override');
  });

  it('should use the defaults without a shop', async () => {
    const result = await service.getEmailContent(null, OTP_KEY, {
      expiresInMinutes: 5,
    });

    expect(pageContentsClientService.getPageContents).not.toHaveBeenCalled();
    expect(result.subject).toBe(CONTENT_PAGE_DEFAULTS[OTP_KEY].subject);
    expect(result.texts.text).toBe(
      'Використайте код нижче, щоб продовжити. Він дійсний протягом 5 хвилин.',
    );
  });

  it('should use the defaults for pages missing from the response', async () => {
    pageContentsClientService.getPageContents.mockResolvedValue({});

    const result = await service.getEmailContent(SHOP_ID, OTP_KEY, {});

    expect(result.subject).toBe(CONTENT_PAGE_DEFAULTS[OTP_KEY].subject);
  });

  it('should fall back to the defaults when loading fails', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    pageContentsClientService.getPageContents.mockRejectedValue(
      new Error('db down'),
    );

    const result = await service.getEmailContent(SHOP_ID, OTP_KEY, {});

    expect(result.subject).toBe(CONTENT_PAGE_DEFAULTS[OTP_KEY].subject);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('db down'));
  });

  it('should log non-Error failures too', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    pageContentsClientService.getPageContents.mockRejectedValue('boom');

    await service.getEmailContent(SHOP_ID, OTP_KEY, {});

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });
});
