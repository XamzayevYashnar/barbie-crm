import type { NewsletterInput } from '@bella/shared';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { subscribeNewsletter } from './service.js';

export async function subscribeNewsletterController(req: Request, res: Response): Promise<void> {
  const { email } = req.body as NewsletterInput;
  const result = await subscribeNewsletter(email);
  sendSuccess(res, result, result.alreadySubscribed ? 200 : 201);
}
