import { Router } from 'express';
import { getPublicSettingsController } from './controller.js';

export const settingsRouter = Router();

settingsRouter.get('/', getPublicSettingsController);
