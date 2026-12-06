import { getDashboardAnalytics } from '../services/analytics.service.js';

export async function getAnalyticsDashboard(req, res, next) {
  try {
    const analytics = await getDashboardAnalytics(req.user);
    return res.json({
      success: true,
      analytics,
    });
  } catch (err) {
    return next(err);
  }
}
