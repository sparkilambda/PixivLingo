import type { Env } from './env';

export type MailSender = {
  sendSignInCode(email: string, code: string): Promise<void>;
};

export const consoleMailSender: MailSender = {
  async sendSignInCode(email, code) {
    console.log(`PixivLingo sign-in code for ${email}: ${code}`);
  },
};

export function mailSenderFromEnv(env: Env): MailSender | null {
  if (env.MAIL_SENDER === 'console') {
    return consoleMailSender;
  }
  return null;
}
