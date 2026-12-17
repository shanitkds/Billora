import { getAuthUser } from '../lib/auth';
import { sendOk } from '../utils/ApiResponse';
import type { Request, Response } from 'express';
import { getDashboard } from '../services/dashboard.service';

export async function get(req: Request, res: Response): Promise<void> {
  sendOk(res, await getDashboard(getAuthUser(req).id));
}
