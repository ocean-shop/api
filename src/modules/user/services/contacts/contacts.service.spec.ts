import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { ContactsService } from './contacts.service';
import { MailService } from '../../../../core/mail/mail.service';
import { EmailContentsService } from '../../../content/services/email-contents/email-contents.service';

describe('ContactsService', () => {
  let service: ContactsService;
  let mailService: { sendMail: jest.Mock };
  let configService: { get: jest.Mock };
  let emailContentsService: { getEmailContent: jest.Mock };

  const SHOP_ID = '3f1c2b9e-8a4d-4e2f-9b1a-2c3d4e5f6a7b';
  const EMAIL_CONTENT = {
    subject: 'Нове повідомлення від Іван',
    texts: { title: 'Нове повідомлення' },
  };

  const dto = {
    username: 'Іван',
    contact: 'ivan@example.com',
    message: 'Хочу дізнатися про доставку',
  };

  beforeEach(async () => {
    mailService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    configService = { get: jest.fn().mockReturnValue('admin@shop.com') };
    emailContentsService = {
      getEmailContent: jest.fn().mockResolvedValue(EMAIL_CONTENT),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContactsService,
        { provide: MailService, useValue: mailService },
        { provide: ConfigService, useValue: configService },
        { provide: EmailContentsService, useValue: emailContentsService },
      ],
    }).compile();

    service = module.get<ContactsService>(ContactsService);
  });

  it('should send the contact message to ADMIN_EMAIL with the shop copy', async () => {
    await service.sendContactMessage({ ...dto, shopId: SHOP_ID });

    expect(configService.get).toHaveBeenCalledWith('ADMIN_EMAIL');
    expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
      SHOP_ID,
      'email-contact-us',
      { username: 'Іван', contact: 'ivan@example.com' },
    );
    expect(mailService.sendMail).toHaveBeenCalledWith({
      to: 'admin@shop.com',
      subject: 'Нове повідомлення від Іван',
      template: 'contact-us',
      context: { ...EMAIL_CONTENT, ...dto },
    });
  });

  it('should use the default copy when no shop is given', async () => {
    await service.sendContactMessage(dto);

    expect(emailContentsService.getEmailContent).toHaveBeenCalledWith(
      undefined,
      'email-contact-us',
      { username: 'Іван', contact: 'ivan@example.com' },
    );
  });

  it('should throw when ADMIN_EMAIL is not set', async () => {
    configService.get.mockReturnValue(undefined);

    await expect(service.sendContactMessage(dto)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(emailContentsService.getEmailContent).not.toHaveBeenCalled();
    expect(mailService.sendMail).not.toHaveBeenCalled();
  });

  it('should propagate mailer errors', async () => {
    mailService.sendMail.mockRejectedValue(new Error('Resend down'));

    await expect(service.sendContactMessage(dto)).rejects.toThrow(
      'Resend down',
    );
  });
});
