import * as notificationService from '../services/notification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (_req, res) => {
  const data = await notificationService.listNotifications();
  res.json({ success: true, data, count: data.length });
});

export const count = asyncHandler(async (_req, res) => {
  const count = await notificationService.getNotificationCount();
  res.json({ success: true, data: { count } });
});

export const acknowledge = asyncHandler(async (req, res) => {
  assertValid(req);
  const data = await notificationService.acknowledgeNotification(req.params.key);
  res.json({ success: true, data, message: 'Notification acknowledged' });
});
