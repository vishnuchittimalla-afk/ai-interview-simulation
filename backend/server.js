import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDatabase from "./config/db.js";
import InterviewAttempt from "./models/InterviewAttempt.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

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

app.get("/api/health", (request, response) => {
  response.json({
    message: "InterviewAI backend is running",
  });
});

app.get("/api/questions", (request, response) => {
  const role = request.query.role;

  const roleQuestions = questions[role] || questions["Frontend Developer"];

  response.json({
    role: role || "Frontend Developer",
    questions: roleQuestions,
  });
});

app.post("/api/assessments", async (request, response) => {
  const { role, difficulty, answer } = request.body;

  if (!answer || !answer.trim()) {
    return response.status(400).json({
      message: "Answer is required.",
    });
  }

  try {
    const aiResponse = await fetch("http://localhost:8000/assess", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        role,
        difficulty,
        answer,
      }),
    });

    if (!aiResponse.ok) {
      throw new Error("FastAPI assessment request failed.");
    }

    const analysis = await aiResponse.json();

    const savedAttempt = await InterviewAttempt.create({
      role: analysis.role,
      difficulty: analysis.difficulty,
      answer,
      wordCount: analysis.word_count,
      overallScore: analysis.overall_score,
      scores: analysis.scores,
      suggestion: analysis.suggestions[0],
    });

    response.status(201).json({
      id: savedAttempt._id,
      role: analysis.role,
      difficulty: analysis.difficulty,
      wordCount: analysis.word_count,
      overallScore: analysis.overall_score,
      scores: analysis.scores,
      suggestion: analysis.suggestions[0],
      suggestions: analysis.suggestions,
    });
  } catch (error) {
    console.error("AI service error:", error.message);

    response.status(500).json({
      message: "Could not assess the answer using the AI service.",
    });
  }



});

connectDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Backend server is running at http://localhost:${PORT}`);
    });
  })
  .catch(() => {
    process.exit(1);
  });