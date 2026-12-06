import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.service.js';

export async function getMyNotifications(req, res, next) {
  try {
    const result = await listUserNotifications(req.user.id, {
      unreadOnly: req.query.unreadOnly === 'true',
      limit: req.query.limit,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function readNotification(req, res, next) {
  try {
    const notification = await markNotificationRead({
      id: req.params.id,
      userId: req.user.id,
    });

    return res.json({
      success: true,
      notification,
    });
  } catch (err) {
    return next(err);
  }
}

export async function readAllNotifications(req, res, next) {
  try {
    const updatedCount = await markAllNotificationsRead(req.user.id);
    return res.json({
      success: true,
      updatedCount,
    });
  } catch (err) {
    return next(err);
  }
}
