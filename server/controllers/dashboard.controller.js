import * as dashboardService from '../services/dashboard.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const summary = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getDashboardSummary();
  res.json({ success: true, data });
});

export const salesTrend = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getSalesTrend();
  res.json({ success: true, data });
});
