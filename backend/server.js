
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import connectDatabase from "./config/db.js";
import InterviewAttempt from "./models/InterviewAttempt.js";


// ==========================================
// 1. ENVIRONMENT CONFIGURATION
// ==========================================

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

const AI_SERVICE_URL =
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

const AI_TIMEOUT = 90000;


// ==========================================
// 2. MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: FRONTEND_URL,
  })
);

app.use(
  express.json({
    limit: "100kb",
  })
);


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


// ==========================================
// 5. QUESTIONS ENDPOINT
// ==========================================

app.get("/api/questions", (request, response) => {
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

app.post("/api/assessments", async (request, response) => {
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

  if (!isValidString(difficulty, 2, 30)) {
    return response.status(400).json({
      message: "A valid difficulty is required.",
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
    console.log("Sending assessment request to FastAPI");

    const aiResponse = await fetch(
      `${AI_SERVICE_URL}/assess`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(assessmentRequest),

        signal: AbortSignal.timeout(AI_TIMEOUT),
      }
    );


    // Handle FastAPI errors
    if (!aiResponse.ok) {
      console.error(
        `FastAPI returned HTTP ${aiResponse.status}`
      );

      const supportedStatuses = [
        400,
        422,
        502,
        503,
        504,
      ];

      const status = supportedStatuses.includes(
        aiResponse.status
      )
        ? aiResponse.status
        : 502;

      const messages = {
        400: "Invalid assessment request.",
        422: "Assessment request validation failed.",
        502: "The AI provider could not assess the answer.",
        503: "The AI assessment service is unavailable.",
        504: "The AI assessment timed out. Please try again.",
      };

      return response.status(status).json({
        message: messages[status],
      });
    }


    // Parse and validate FastAPI response
    analysis = await aiResponse.json();

    if (!isValidAssessment(analysis)) {
      console.error("Invalid assessment response from FastAPI");

      return response.status(502).json({
        message: "The AI service returned an invalid assessment.",
      });
    }

  } catch (error) {
    console.error(
      "AI communication error:",
      error.message
    );

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      return response.status(504).json({
        message:
          "The AI assessment timed out. Please try again.",
      });
    }

    return response.status(502).json({
      message:
        "Could not communicate with the AI assessment service.",
    });
  }


  // ----------------------------------------
  // Save assessment to MongoDB
  // ----------------------------------------

  try {
    const savedAttempt = await InterviewAttempt.create({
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
    console.error(
      "Database persistence error:",
      error.message
    );

    return response.status(500).json({
      message:
        "The assessment was generated but could not be saved.",
    });
  }
});


// ==========================================
// 9. GLOBAL ERROR HANDLER
// ==========================================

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
    error.message
  );

  return response.status(500).json({
    message: "An unexpected server error occurred.",
  });
});


// ==========================================
// 10. DATABASE CONNECTION AND SERVER START
// ==========================================

connectDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(
        `Backend server is running at http://localhost:${PORT}`
      );
    });
  })
  .catch(() => {
    console.error("Failed to start backend server");
    process.exit(1);
  });
