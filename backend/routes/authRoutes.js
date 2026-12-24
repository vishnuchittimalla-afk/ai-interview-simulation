import express from "express";

import {
  rateLimit,
} from "express-rate-limit";

import {

  registerUser,

  loginUser,

  getCurrentUser,

  logoutUser,

} from "../controllers/authController.js";

import {
  requireAuth,
} from "../middleware/authMiddleware.js";


const router = express.Router();


// ==========================================
// REGISTRATION RATE LIMITER
// ==========================================

const registrationLimiter = rateLimit({

  windowMs: 15 * 60 * 1000,

  limit: 10,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {

    message:
      "Too many registration requests. Please try again later.",
  },
});


// ==========================================
// LOGIN RATE LIMITER
// ==========================================

const loginLimiter = rateLimit({

  windowMs: 15 * 60 * 1000,

  limit: 10,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  skipSuccessfulRequests: true,

  message: {

    message:
      "Too many login attempts. Please try again later.",
  },
});


// ==========================================
// REGISTER
// ==========================================

router.post(

  "/register",

  registrationLimiter,

  registerUser
);


// ==========================================
// LOGIN
// ==========================================

router.post(

  "/login",

  loginLimiter,

  loginUser
);


// ==========================================
// CURRENT USER
// ==========================================

router.get(

  "/me",

  requireAuth,

  getCurrentUser
);


// ==========================================
// LOGOUT
// ==========================================

router.post(

  "/logout",

  logoutUser
);


export default router;