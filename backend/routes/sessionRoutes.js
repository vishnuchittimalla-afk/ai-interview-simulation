import express from "express";

import {
  createSession,
  getSessionById,
  getInterviewHistory,
} from "../controllers/sessionController.js";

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
  createSession
);


// ==========================================
// GET INTERVIEW HISTORY
// ==========================================

router.get(
  "/",
  getInterviewHistory
);


// ==========================================
// GET SPECIFIC INTERVIEW SESSION
// ==========================================

router.get(
  "/:id",
  getSessionById
);


export default router;