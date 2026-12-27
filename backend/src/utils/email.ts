import { STORE_NAME } from '@bella/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  if (!env.EMAIL_API_KEY) {
    if (env.isDevelopment) {
      // Development fallback only (no EMAIL_API_KEY configured).
      logger.info(
        { subject: input.subject, devEmailPreview: input.text },
        'Password reset email logged in development mode',
      );
      return;
    }
    if (env.isTest) {
      return;
    }
    logger.error('EMAIL_API_KEY is not configured in production; email was not sent');
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMAIL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    logger.error({ status: response.status, bodyLength: body.length }, 'Resend API request failed');
    throw new Error('Email delivery failed');
  }
}

export function buildPasswordResetEmail(resetUrl: string, recipientName: string): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = recipientName.replace(/[<>&"']/g, '');
  const subject = `Parolni tiklash — ${STORE_NAME}`;
  const text = `Salom, ${safeName}!\n\nParolni tiklash uchun quyidagi havolaga o'ting (30 daqiqa amal qiladi):\n${resetUrl}\n\nAgar siz bu so'rovni yubormagan bo'lsangiz, xatga e'tibor bermang.`;
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #292329; background: #FFF9F5; padding: 24px;">
      <div style="max-width: 480px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; padding: 32px; border: 1px solid #FCE4EC;">
        <h1 style="font-family: Georgia, serif; font-size: 24px; margin: 0 0 16px;">${STORE_NAME}</h1>
        <p style="margin: 0 0 16px;">Salom, ${safeName}!</p>
        <p style="margin: 0 0 24px; color: #6B666B; line-height: 1.5;">
          Parolni tiklash uchun quyidagi tugmani bosing. Havola 30 daqiqa davomida amal qiladi va faqat bir marta ishlatiladi.
        </p>
        <a href="${resetUrl}" style="display: inline-block; background: #F8C8DC; color: #292329; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 12px;">
          Parolni tiklash
        </a>
        <p style="margin: 24px 0 0; font-size: 13px; color: #6B666B;">
          Agar siz bu so'rovni yubormagan bo'lsangiz, ushbu xatga e'tibor bermang.
        </p>
      </div>
    </div>
  `;
  return { subject, html, text };
}
