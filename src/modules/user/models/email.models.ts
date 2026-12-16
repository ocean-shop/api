export type SendOtpEmailJobData = {
  email: string;
  code: string;
  /** Shop whose email copy to use; null uses the defaults. */
  shopId?: string | null;
};
