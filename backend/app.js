
import express from "express";
import {
  FRONTEND_DIST,
  getTrustProxyHops,
  shouldServeFrontend,
} from "./config/deployment.js";
import cors from "cors";

import mongoose from "mongoose";

import InterviewAttempt from "./models/InterviewAttempt.js";
import sessionRoutes from "./routes/sessionRoutes.js";

import authRoutes from "./routes/authRoutes.js";

import cookieParser from "cookie-parser";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import helmet from "helmet";
import {
  csrfProtection,
} from "./middleware/csrfMiddleware.js";

import {
  globalApiLimiter,
  questionGenerationLimiter,
  assessmentLimiter,
} from "./middleware/rateLimitMiddleware.js";


import {
  requireAuth,
} from "./middleware/authMiddleware.js";




import {
  generateQuestions,
  assessAnswer,
  AIServiceError,
} from "./services/aiService.js";



// ==========================================
// 1. ENVIRONMENT CONFIGURATION
// ==========================================



const app = express();
app.set("trust proxy", getTrustProxyHops());
app.disable("x-powered-by");
app.use(helmet());



const AI_SERVICE_URL =
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

const AI_TIMEOUT = 90000;

const ALLOWED_DIFFICULTIES = [
  "Beginner",
  "Intermediate",
  "Advanced",
];


// ==========================================
// 2. MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin:
      process.env.FRONTEND_URL ||
      "http://localhost:5173",

    credentials: true,

    exposedHeaders: [
      "Retry-After",
      "RateLimit",
      "RateLimit-Policy",
    ],
  })
);
app.use("/api", (request, response, next) => {
  if (request.method === "GET" && ["/health", "/ready"].includes(request.path)) {
    return next();
  }
  return globalApiLimiter(request, response, next);
});
app.use("/api", csrfProtection);
app.use(
  express.json({
    limit: "100kb",
  })
);
app.use(cookieParser());

// ==========================================
// BROWSER REQUEST ORIGIN VALIDATION
// ==========================================

app.use("/api", (request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
});

const trustedFrontendOrigin = new URL(

  process.env.FRONTEND_URL ||
  "http://localhost:5173"

).origin;


app.use((request, response, next) => {

  const safeMethods = [
    "GET",
    "HEAD",
    "OPTIONS",
  ];


  if (
    safeMethods.includes(request.method)
  ) {

    return next();
  }


  const origin = request.get("Origin");


  if (origin) {

    if (origin !== trustedFrontendOrigin) {

      return response.status(403).json({

        message:
          "Request origin is not allowed.",
      });
    }

    return next();
  }


  // Permit non-browser clients such as cURL,
  // but reject ambiguous cookie-authenticated
  // mutations without an Origin header.

  if (
    request.cookies?.interviewai_token
  ) {

    return response.status(403).json({

      message:
        "Origin header required.",
    });
  }


  return next();
});



app.use("/api/auth", authRoutes);

app.use("/api/sessions", sessionRoutes);

app.use("/api/analytics", analyticsRoutes);

// ==========================================
// 3. TEMPORARY QUESTION BANK
// ==========================================

const questions = {
  "Frontend Developer": [
    "What is the difference between React state and props?",
    "What is the purpose of useState in React?",
    "How does CSS Flexbox help create responsive layouts?",
  ],

  "Backend Developer": [
    "What is the purpose of an API in a web application?",
    "What is the difference between GET and POST requests?",
    "Why do backend applications use databases?",
  ],

  "Data Analyst": [
    "What is SQL used for?",
    "What is the difference between a primary key and a foreign key?",
    "How would you find duplicate values in a database table?",
  ],

  "Software Tester": [
    "What is the difference between manual and automation testing?",
    "What is regression testing?",
    "Why is testing important in software development?",
  ],
};


// ==========================================
// 4. HEALTH CHECK ENDPOINT
// ==========================================

app.get("/api/health", (request, response) => {
  response.json({
    message: "InterviewAI backend is running",
    version: "2.0.0",
  });
});


// Readiness is distinct from process liveness.
app.get("/api/ready", (request, response) => {
  const ready = mongoose.connection.readyState === 1;
  return response.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",
    database: ready ? "connected" : "disconnected",
  });
});

// ==========================================
// 5. QUESTIONS ENDPOINT
// ==========================================

app.get("/api/questions", requireAuth, (request, response) => {
  const requestedRole = request.query.role;

  const role =
    typeof requestedRole === "string" &&
      Object.hasOwn(questions, requestedRole)
      ? requestedRole
      : "Frontend Developer";

  response.json({
    role,
    questions: questions[role],
  });
});


// ==========================================
// AI QUESTION GENERATION ENDPOINT
// ==========================================

app.post(
  "/api/questions/generate", requireAuth,
  questionGenerationLimiter,
  async (request, response) => {

    const {
      role,
      skills,
      difficulty,
      question_count = 5,
    } = request.body ?? {};


    // ======================================
    // VALIDATE JOB ROLE
    // ======================================

    if (
      typeof role !== "string" ||
      role.trim().length < 2 ||
      role.trim().length > 100
    ) {
      return response.status(400).json({
        message: "A valid job role is required.",
      });
    }


    // ======================================
    // VALIDATE SELECTED SKILLS
    // ======================================

    if (
      !Array.isArray(skills) ||
      skills.length < 1 ||
      skills.length > 5
    ) {
      return response.status(400).json({
        message: "Select between 1 and 5 skills.",
      });
    }

    const invalidSkill = skills.some(
      (skill) =>
        typeof skill !== "string" ||
        skill.trim().length < 1 ||
        skill.trim().length > 80
    );

    if (invalidSkill) {
      return response.status(400).json({
        message: "Every skill must be a valid string.",
      });
    }

    const normalizedSkills = skills.map(
      (skill) => skill.trim()
    );

    const uniqueSkills = new Set(
      normalizedSkills.map(
        (skill) => skill.toLowerCase()
      )
    );

    if (
      uniqueSkills.size !== normalizedSkills.length
    ) {
      return response.status(400).json({
        message: "Duplicate skills are not allowed.",
      });
    }


    // ======================================
    // VALIDATE DIFFICULTY
    // ======================================

    if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
      return response.status(400).json({
        message: "Invalid interview difficulty.",
      });
    }


    // ======================================
    // VALIDATE QUESTION COUNT
    // ======================================

    const allowedQuestionCounts = [3, 5, 10];

    if (
      !allowedQuestionCounts.includes(question_count)
    ) {
      return response.status(400).json({
        message: "Question count must be 3, 5 or 10.",
      });
    }


    // ======================================
    // GENERATE QUESTIONS
    // ======================================

    try {

      const configuration = {
        role: role.trim(),
        skills: normalizedSkills,
        difficulty,
        question_count,
      };

      const result = await generateQuestions(
        configuration
      );


      // Basic upstream response validation

      if (
        !result ||
        !Array.isArray(result.questions) ||
        result.questions.length !== question_count ||
        result.questions.some(
          (item, index) =>
            !item ||
            item.id !== index + 1 ||
            !normalizedSkills.includes(item.skill) ||
            typeof item.question !== "string" ||
            !item.question.trim()
        )
      ) {
        throw new AIServiceError(
          "Invalid question generation response.",
          502
        );
      }


      return response.status(200).json({
        role: configuration.role,
        skills: configuration.skills,
        difficulty: configuration.difficulty,
        question_count: configuration.question_count,
        questions: result.questions,
      });

    } catch (error) {

      if (error instanceof AIServiceError) {
        return response.status(
          error.statusCode
        ).json({
          message: error.message,
        });
      }

      console.error(
        "Unexpected question generation error:",
        error.name
      );

      return response.status(500).json({
        message: "An unexpected error occurred.",
      });
    }
  }
);


// ==========================================
// 6. INPUT VALIDATION HELPER
// ==========================================

function isValidString(value, minLength, maxLength) {
  return (
    typeof value === "string" &&
    value.trim().length >= minLength &&
    value.trim().length <= maxLength
  );
}


// ==========================================
// 7. AI RESPONSE VALIDATION HELPER
// ==========================================

function isValidScore(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function isValidAssessment(analysis) {
  if (
    !analysis ||
    typeof analysis !== "object" ||
    !analysis.scores
  ) {
    return false;
  }

  const requiredScores = [
    "clarity",
    "relevance",
    "correctness",
    "completeness",
  ];

  const validScores = requiredScores.every(
    (field) => isValidScore(analysis.scores[field])
  );

  return (
    validScores &&
    isValidScore(analysis.overall_score) &&
    Number.isInteger(analysis.word_count) &&
    analysis.word_count >= 0 &&
    Array.isArray(analysis.strengths) &&
    analysis.strengths.length <= 2 &&
    analysis.strengths.every(
      (item) => isValidString(item, 1, 1000)
    ) &&
    Array.isArray(analysis.suggestions) &&
    analysis.suggestions.length === 2 &&
    analysis.suggestions.every(
      (item) => isValidString(item, 1, 1000)
    ) &&
    isValidString(analysis.feedback, 1, 1000)
  );
}


// ==========================================
// 8. ASSESSMENT ENDPOINT
// ==========================================

app.post("/api/assessments", requireAuth, assessmentLimiter, async (request, response) => {
  const {
    role,
    difficulty,
    question,
    answer,
  } = request.body || {};


  // ----------------------------------------
  // Validate incoming request
  // ----------------------------------------

  if (!isValidString(role, 2, 100)) {
    return response.status(400).json({
      message: "A valid job role is required.",
    });
  }

  if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
  return response.status(400).json({
    message: "Invalid interview difficulty.",
  });
}

  if (!isValidString(question, 3, 2000)) {
    return response.status(400).json({
      message: "A valid interview question is required.",
    });
  }

  if (!isValidString(answer, 1, 10000)) {
    return response.status(400).json({
      message:
        "Answer is required and must not exceed 10000 characters.",
    });
  }


  // ----------------------------------------
  // Prepare validated request data
  // ----------------------------------------

  const assessmentRequest = {
    role: role.trim(),
    difficulty: difficulty.trim(),
    question: question.trim(),
    answer: answer.trim(),
  };

  const startTime = Date.now();

  let analysis;


  // ----------------------------------------
  // Communicate with FastAPI
  // ----------------------------------------

  try {
    analysis = await assessAnswer(assessmentRequest);

    if (!isValidAssessment(analysis)) {
      console.error("Invalid assessment response from FastAPI");

      return response.status(502).json({
        message: "The AI service returned an invalid assessment.",
      });
    }

  } catch (error) {
    if (error instanceof AIServiceError) {
      return response.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("Unexpected AI assessment error:", error.name);

    return response.status(502).json({
      message: "Could not communicate with the AI assessment service.",
    });
  }


  // ----------------------------------------
  // Save assessment to MongoDB
  // ----------------------------------------

  try {
    console.log(
      "MongoDB connection state:",
      mongoose.connection.readyState
    );
    const savedAttempt = await InterviewAttempt.create({
      userId: request.user._id,
      role: assessmentRequest.role,
      difficulty: assessmentRequest.difficulty,
      question: assessmentRequest.question,
      answer: assessmentRequest.answer,

      wordCount: analysis.word_count,

      overallScore: analysis.overall_score,

      scores: {
        clarity: analysis.scores.clarity,
        relevance: analysis.scores.relevance,
        correctness: analysis.scores.correctness,
        completeness: analysis.scores.completeness,
      },

      strengths: analysis.strengths,

      suggestions: analysis.suggestions,

      suggestion: analysis.suggestions[0],

      feedback: analysis.feedback,

      assessmentVersion: "2.0.0",
    });

    const elapsedTime =
      (Date.now() - startTime) / 1000;

    console.log(
      `Assessment saved successfully in ${elapsedTime.toFixed(2)} seconds`
    );


    // --------------------------------------
    // Return result to frontend
    // --------------------------------------

    return response.status(201).json({
      id: savedAttempt._id,

      role: savedAttempt.role,
      difficulty: savedAttempt.difficulty,
      question: savedAttempt.question,

      wordCount: savedAttempt.wordCount,
      overallScore: savedAttempt.overallScore,

      scores: savedAttempt.scores,

      strengths: savedAttempt.strengths,

      suggestion: savedAttempt.suggestion,
      suggestions: savedAttempt.suggestions,

      feedback: savedAttempt.feedback,

      assessmentVersion: savedAttempt.assessmentVersion,

      createdAt: savedAttempt.createdAt,
    });

  } catch (error) {
    console.error("Assessment save failed:", error.name, error.code ?? "");

    return response.status(500).json({
      message:
        "The assessment was generated but could not be saved.",
    });
  }
});


// ==========================================
// 9. GLOBAL ERROR HANDLER
// ==========================================

// Never return frontend HTML for unknown API endpoints.
app.use("/api", (request, response) => {
  return response.status(404).json({ message: "API endpoint not found." });
});

// Serve the compiled React app under the same origin as /api.
if (shouldServeFrontend()) {
  app.use(express.static(FRONTEND_DIST, { index: "index.html" }));
}

app.use((error, request, response, next) => {
  if (response.headersSent) {
    return next(error);
  }

  if (error.type === "entity.parse.failed") {
    return response.status(400).json({
      message: "Invalid JSON request body.",
    });
  }

  if (error.type === "entity.too.large") {
    return response.status(413).json({
      message: "Request body is too large.",
    });
  }

  console.error(
    "Unexpected backend error:",
    error.name
  );

  return response.status(500).json({
    message: "An unexpected server error occurred.",
  });
});


// ==========================================
// 10. DATABASE CONNECTION AND SERVER START
// ==========================================

export default app;