
import { rateLimit } from "express-rate-limit";

// ==========================================
// GLOBAL API RATE LIMITER
// ==========================================

export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 200,

  standardHeaders: "draft-7",
  legacyHeaders: false,

  message: {
    message:
      "Too many API requests. Please try again later.",
  },
});

// ==========================================
// AUTHENTICATED USER RATE LIMITER FACTORY
// ==========================================

function createUserRateLimiter({
  limit,
  windowMs = 60 * 1000,
  message,
}) {
  return rateLimit({
    windowMs,
    limit,

    standardHeaders: "draft-7",
    legacyHeaders: false,

    keyGenerator: (request) => {
      return request.user._id.toString();
    },

    message: {
      message,
    },
  });
}

// ==========================================
// QUESTION GENERATION
// ==========================================

export const questionGenerationLimiter =
  createUserRateLimiter({
    limit: 5,
    message:
      "Too many question generation requests. Please wait before starting another interview.",
  });

// ==========================================
// ANSWER ASSESSMENT
// ==========================================

export const assessmentLimiter =
  createUserRateLimiter({
    limit: 15,
    message:
      "Too many assessment requests. Please wait before submitting another answer.",
  });

// ==========================================
// SESSION CREATION
// ==========================================

export const sessionCreationLimiter =
  createUserRateLimiter({
    limit: 10,
    message:
      "Too many session creation requests. Please try again later.",
  });

// ==========================================
// SESSION RETRIEVAL
// ==========================================

export const sessionRetrievalLimiter =
  createUserRateLimiter({
    limit: 60,
    message:
      "Too many session retrieval requests. Please try again later.",
  });

// ==========================================
// INTERVIEW HISTORY
// ==========================================

export const historyLimiter =
  createUserRateLimiter({
    limit: 60,
    message:
      "Too many history requests. Please try again later.",
  });

// ==========================================
// PERFORMANCE ANALYTICS
// ==========================================

export const analyticsLimiter =
  createUserRateLimiter({
    limit: 20,
    message:
      "Too many analytics requests. Please try again later.",
  });
