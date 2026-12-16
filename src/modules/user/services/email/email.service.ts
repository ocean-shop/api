import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MailService } from '../../../../core/mail/mail.service';
import {
  EMAIL_QUEUE,
  SEND_OTP_EMAIL_JOB,
} from '../../../../core/queue/constants/queue.constants';
import { isEmailQueueEnabled } from '../../../../core/queue/helpers/queue/queue.helpers';
import { CONTENT_PAGE_KEY } from '../../../content/constants/content-pages.constants';
import { EmailContentsService } from '../../../content/services/email-contents/email-contents.service';
import {
  DEFAULT_OTP_EXPIRE_MS,
  MS_PER_MINUTE,
  OTP_EMAIL_TEMPLATE,
} from '../../constants/email.constants';
import { SendOtpEmailJobData } from '../../models/email.models';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly mailService: MailService,
    private readonly emailContentsService: EmailContentsService,
    // Optional: the queue provider only exists when EMAIL_QUEUE_ENABLED=true.
    @Optional()
    @InjectQueue(EMAIL_QUEUE)
    private readonly emailQueue: Queue<SendOtpEmailJobData> | null = null,
  ) {}

  async sendOtpEmail(
    email: string,
    code: string,
    shopId: string | null = null,
  ): Promise<void> {
    if (isEmailQueueEnabled() && this.emailQueue) {
      await this.emailQueue.add(SEND_OTP_EMAIL_JOB, { email, code, shopId });
      this.logger.log(`Queued OTP email for ${email}`);
      return;
    }

    await this.sendOtpEmailNow(email, code, shopId);
  }

  async sendOtpEmailNow(
    email: string,
    code: string,
    shopId: string | null = null,
  ): Promise<void> {
    const expiresInMinutes = this.getOtpExpiryMinutes();
    const content = await this.emailContentsService.getEmailContent(
      shopId,
      CONTENT_PAGE_KEY.EMAIL_OTP_CODE,
      { expiresInMinutes },
    );

    await this.mailService.sendMail({
      to: email,
      subject: content.subject,
      template: OTP_EMAIL_TEMPLATE,
      context: { ...content, code, expiresInMinutes },
    });
    this.logger.log(`Sent OTP email to ${email}`);
  }

  private getOtpExpiryMinutes(): number {
    const expireMs = process.env.OTP_EXPIRE
      ? parseInt(process.env.OTP_EXPIRE, 10)
      : DEFAULT_OTP_EXPIRE_MS;
    return Math.round(expireMs / MS_PER_MINUTE);
  }
}
