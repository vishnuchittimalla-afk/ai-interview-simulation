import express from "express";

import {
  getPerformanceAnalytics,
} from "../controllers/analyticsController.js";

import {
  requireAuth,
} from "../middleware/authMiddleware.js";

import {
  analyticsLimiter,
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// Protect all analytics endpoints.
router.use(requireAuth);

// Retrieve current user's analytics.
router.get("/", analyticsLimiter,getPerformanceAnalytics);

export default router;