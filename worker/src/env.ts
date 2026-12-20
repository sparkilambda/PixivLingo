export type MailSenderName = 'console' | 'none';

export type Env = {
  DB: D1Database;
  AUTH_SECRET: string;
  MAIL_SENDER: MailSenderName;
};
