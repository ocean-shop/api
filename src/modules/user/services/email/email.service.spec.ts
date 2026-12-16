import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';

import { EmailService } from './email.service';
import { MailService } from '../../../../core/mail/mail.service';
import {
  EMAIL_QUEUE,
  SEND_OTP_EMAIL_JOB,
} from '../../../../core/queue/constants/queue.constants';
import { EmailContentsService } from '../../../content/services/email-contents/email-contents.service';

describe('EmailService', () => {
  let mailService: any;
  let emailQueue: any;
  let emailContentsService: { getEmailContent: jest.Mock };

  const SHOP_ID = '3f1c2b9e-8a4d-4e2f-9b1a-2c3d4e5f6a7b';
  const EMAIL_CONTENT = {
    subject: 'Ваш код підтвердження',
    texts: { title: 'Код', text: 'Дійсний 5 хвилин', note: '' },
  };

  const createService = async (withQueue: boolean): Promise<EmailService> => {
    const providers: any[] = [
      EmailService,
      { provide: MailService, useValue: mailService },
      { provide: EmailContentsService, useValue: emailContentsService },
    ];

    if (withQueue) {
      providers.push({
        provide: getQueueToken(EMAIL_QUEUE),
        useValue: emailQueue,
      });
    }

    const module: TestingModule = await Test.createTestingModule({
      providers,
    }).compile();

    return module.get<EmailService>(EmailService);
  };

  beforeEach(() => {
    mailService = {
      sendMail: jest.fn().mockResolvedValue(undefined),
    };
    emailQueue = {
      add: jest.fn().mockResolvedValue(undefined),
    };
    emailContentsService = {
      getEmailContent: jest.fn().mockResolvedValue(EMAIL_CONTENT),
    };
    delete process.env.EMAIL_QUEUE_ENABLED;
    delete process.env.OTP_EXPIRE;
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete process.env.EMAIL_QUEUE_ENABLED;
    delete process.env.OTP_EXPIRE;
  });

  describe('sendOtpEmail', () => {
    it('should send the email directly when the queue is disabled', async () => {
      const service = await createService(true);

      await service.sendOtpEmail('test@example.com', '2110', SHOP_ID);

      expect(emailQueue.add).not.toHaveBeenCalled();
      expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
        SHOP_ID,
        'email-otp-code',
        { expiresInMinutes: 5 },
      );
      expect(mailService.sendMail).toHaveBeenCalledWith({
        to: 'test@example.com',
        subject: 'Ваш код підтвердження',
        template: 'otp-code',
        context: { ...EMAIL_CONTENT, code: '2110', expiresInMinutes: 5 },
      });
    });

    it('should use the default copy when no shop is given', async () => {
      const service = await createService(false);

      await service.sendOtpEmail('test@example.com', '2110');

      expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
        null,
        'email-otp-code',
        { expiresInMinutes: 5 },
      );
    });

    it('should enqueue the email with its shop when the queue is enabled', async () => {
      process.env.EMAIL_QUEUE_ENABLED = 'true';
      const service = await createService(true);

      await service.sendOtpEmail('test@example.com', '2110', SHOP_ID);

      expect(emailQueue.add).toHaveBeenCalledWith(SEND_OTP_EMAIL_JOB, {
        email: 'test@example.com',
        code: '2110',
        shopId: SHOP_ID,
      });
      expect(emailContentsService.getEmailContent).not.toHaveBeenCalled();
      expect(mailService.sendMail).not.toHaveBeenCalled();
    });

    it('should fall back to direct send when enabled but no queue is registered', async () => {
      process.env.EMAIL_QUEUE_ENABLED = 'true';
      const service = await createService(false);

      await service.sendOtpEmail('test@example.com', '2110');

      expect(mailService.sendMail).toHaveBeenCalled();
    });

    it('should propagate mailer errors', async () => {
      mailService.sendMail.mockRejectedValue(new Error('Resend down'));
      const service = await createService(false);

      await expect(
        service.sendOtpEmail('test@example.com', '2110'),
      ).rejects.toThrow('Resend down');
    });
  });

  describe('sendOtpEmailNow', () => {
    it('should compute expiry minutes from OTP_EXPIRE', async () => {
      process.env.OTP_EXPIRE = '120000';
      const service = await createService(false);

      await service.sendOtpEmailNow('test@example.com', '2110');

      expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
        null,
        'email-otp-code',
        { expiresInMinutes: 2 },
      );
      expect(mailService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          context: { ...EMAIL_CONTENT, code: '2110', expiresInMinutes: 2 },
        }),
      );
    });
  });
});
