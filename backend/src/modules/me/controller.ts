import type { Request, Response } from 'express';
import { Errors } from '../../utils/errors.js';
import { sendSuccess } from '../../utils/response.js';
import {
  changePassword,
  createAddress,
  deleteAddress,
  getMe,
  listAddresses,
  updateAddress,
  updateMe,
} from './service.js';

function getUserId(req: Request): string {
  if (!req.user) throw Errors.unauthorized();
  return req.user.id;
}

export async function getMeController(req: Request, res: Response): Promise<void> {
  const user = await getMe(getUserId(req));
  sendSuccess(res, user);
}

export async function updateMeController(req: Request, res: Response): Promise<void> {
  const user = await updateMe(getUserId(req), req.body);
  sendSuccess(res, user);
}

export async function changePasswordController(req: Request, res: Response): Promise<void> {
  await changePassword(getUserId(req), req.body);
  sendSuccess(res, { message: 'Parol muvaffaqiyatli yangilandi' });
}

export async function listAddressesController(req: Request, res: Response): Promise<void> {
  const addresses = await listAddresses(getUserId(req));
  sendSuccess(res, addresses);
}

export async function createAddressController(req: Request, res: Response): Promise<void> {
  const address = await createAddress(getUserId(req), req.body);
  sendSuccess(res, address, 201);
}

export async function updateAddressController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  const address = await updateAddress(getUserId(req), id, req.body);
  sendSuccess(res, address);
}

export async function deleteAddressController(req: Request, res: Response): Promise<void> {
  const { id } = req.validatedParams as { id: string };
  await deleteAddress(getUserId(req), id);
  sendSuccess(res, { deleted: true });
}
