import { getAuthUser } from '../lib/auth';
import { sendOk } from '../utils/ApiResponse';
import type { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';

export async function list(req: Request, res: Response): Promise<void> {
  sendOk(res, await notificationService.listNotifications(getAuthUser(req).id));
}

export async function markAllRead(req: Request, res: Response): Promise<void> {
  await notificationService.markAllNotificationsRead(getAuthUser(req).id);
  sendOk(res, { updated: true });
}
