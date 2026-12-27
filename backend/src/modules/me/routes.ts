import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import {
  changePasswordController,
  createAddressController,
  deleteAddressController,
  getMeController,
  listAddressesController,
  updateAddressController,
  updateMeController,
} from './controller.js';
import {
  addressIdParamSchema,
  addressSchema,
  changePasswordSchema,
  updateAddressSchema,
  updateProfileSchema,
} from './validation.js';

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.get('/', getMeController);
meRouter.patch('/', validateBody(updateProfileSchema), updateMeController);
meRouter.patch('/password', validateBody(changePasswordSchema), changePasswordController);

meRouter.get('/addresses', listAddressesController);
meRouter.post('/addresses', validateBody(addressSchema), createAddressController);
meRouter.patch(
  '/addresses/:id',
  validateParams(addressIdParamSchema),
  validateBody(updateAddressSchema),
  updateAddressController,
);
meRouter.delete('/addresses/:id', validateParams(addressIdParamSchema), deleteAddressController);
