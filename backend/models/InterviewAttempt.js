import mongoose from "mongoose";

const scoreField = () => ({
  type: Number,
  required: true,
  min: 0,
  max: 100,
});

// Individual assessment scores
const scoresSchema = new mongoose.Schema(
  {
    clarity: scoreField(),
    relevance: scoreField(),
    correctness: scoreField(),
    completeness: scoreField(),
  },
  {
    _id: false,
  }
);

// Interview attempt schema
const interviewAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    difficulty: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },

    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    wordCount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Word count must be an integer.",
      },
    },

    overallScore: scoreField(),

    scores: {
      type: scoresSchema,
      required: true,
    },

    strengths: {
      type: [String],
      default: [],
      validate: {
        validator: (items) => items.length <= 2,
        message: "A maximum of two strengths is allowed.",
      },
    },

    suggestions: {
      type: [String],
      required: true,
      validate: {
        validator: (items) => items.length === 2,
        message: "Exactly two suggestions are required.",
      },
    },

    // Preserved for existing frontend compatibility
    suggestion: {
      type: String,
      required: true,
    },

    feedback: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    assessmentVersion: {
      type: String,
      default: "2.0.0",
    },
  },
  {
    timestamps: true,
  }
);

interviewAttemptSchema.index({
  userId: 1,
  createdAt: -1,
});



const InterviewAttempt = mongoose.model(
  "InterviewAttempt",
  interviewAttemptSchema
);

export default InterviewAttempt;
