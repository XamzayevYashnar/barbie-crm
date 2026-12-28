import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { getPublicSettings } from './service.js';

export async function getPublicSettingsController(_req: Request, res: Response): Promise<void> {
  const settings = await getPublicSettings();
  sendSuccess(res, settings);
}
