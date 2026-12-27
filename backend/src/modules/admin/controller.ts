import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { getAdminOverview } from './service.js';

export async function getAdminDashboardController(_req: Request, res: Response): Promise<void> {
  const overview = await getAdminOverview();
  sendSuccess(res, overview);
}
