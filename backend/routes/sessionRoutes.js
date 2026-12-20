import express from "express";

import {
  createSession,
  getSessionById,
} from "../controllers/sessionController.js";

const router = express.Router();

// Save completed interview session.

router.post("/", createSession);

// Retrieve interview session by ID.

router.get("/:id", getSessionById);

export default router;