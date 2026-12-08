import mongoose from "mongoose";

const interviewAttemptSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
    },

    difficulty: {
      type: String,
      required: true,
    },

    answer: {
      type: String,
      required: true,
    },

    wordCount: {
      type: Number,
      required: true,
    },

    overallScore: {
      type: Number,
      required: true,
    },

    scores: {
      type: Object,
      required: true,
    },

    suggestion: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const InterviewAttempt = mongoose.model(
  "InterviewAttempt",
  interviewAttemptSchema
);

export default InterviewAttempt;