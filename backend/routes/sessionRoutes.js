import express from "express";

import {
  createSession,
  getSessionById,
  getInterviewHistory,
} from "../controllers/sessionController.js";
import {
  sessionCreationLimiter,
  sessionRetrievalLimiter,
  historyLimiter,
} from "../middleware/rateLimitMiddleware.js";
import {
  requireAuth,
} from "../middleware/authMiddleware.js";


const router = express.Router();


// ==========================================
// PROTECT ALL SESSION ROUTES
// ==========================================

router.use(requireAuth);


// ==========================================
// CREATE INTERVIEW SESSION
// ==========================================

router.post(
  "/",
  sessionCreationLimiter,
  createSession
);

router.get(
  "/",
  historyLimiter,
  getInterviewHistory
);

router.get(
  "/:id",
  sessionRetrievalLimiter,
  getSessionById
);


export default router;