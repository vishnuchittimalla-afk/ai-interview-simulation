import mongoose from "mongoose";

// ==========================================
// INDIVIDUAL METRIC SCORES
// ==========================================

const averageScoresSchema = new mongoose.Schema(
  {
    clarity: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    relevance: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    correctness: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    completeness: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
  }
);

// ==========================================
// SKILL PERFORMANCE
// ==========================================

const skillPerformanceSchema = new mongoose.Schema(
  {
    skill: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },

    questionCount: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },

    averageScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
  }
);

// ==========================================
// INDIVIDUAL ATTEMPT REFERENCE
// ==========================================

const attemptReferenceSchema = new mongoose.Schema(
  {
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InterviewAttempt",
      required: true,
    },

    questionId: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },

    skill: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
  },
  {
    _id: false,
  }
);

// ==========================================
// INTERVIEW SESSION
// ==========================================

const interviewSessionSchema = new mongoose.Schema(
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
      minlength: 2,
      maxlength: 100,
    },

    skills: {
      type: [
        {
          type: String,
          trim: true,
          minlength: 1,
          maxlength: 80,
        },
      ],

      required: true,

      validate: {
        validator: function (skills) {
          return (
            skills.length >= 1 &&
            skills.length <= 5 &&
            new Set(
              skills.map((skill) => skill.toLowerCase())
            ).size === skills.length
          );
        },

        message: "Select between 1 and 5 unique skills.",
      },
    },

    difficulty: {
      type: String,
      required: true,

      enum: [
        "Beginner",
        "Intermediate",
        "Advanced",
      ],
    },

    questionCount: {
      type: Number,
      required: true,
      enum: [3, 5, 10],
    },

    answeredCount: {
      type: Number,
      required: true,
      min: 3,
      max: 10,
    },

    status: {
      type: String,
      enum: ["completed"],
      default: "completed",
    },

    overallScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    averageScores: {
      type: averageScoresSchema,
      required: true,
    },

    skillPerformance: {
      type: [skillPerformanceSchema],
      required: true,
    },

    attempts: {
      type: [attemptReferenceSchema],

      required: true,

      validate: {
        validator: function (attempts) {
          return (
            attempts.length === this.questionCount &&
            attempts.length === this.answeredCount
          );
        },

        message:
          "Attempt count must match the completed interview length.",
      },
    },

    durationSeconds: {
      type: Number,
      required: true,
      min: 0,
      max: 86400,
    },

    sessionVersion: {
      type: String,
      default: "1.0.0",
    },

    completedAt: {
      type: Date,
      default: Date.now,
    },
  },

  {
    timestamps: true,
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

// Prevent an assessment from belonging
// to multiple interview sessions.
  interviewSessionSchema.index(
  {
    "attempts.attemptId": 1,
  },
  {
    unique: true,
  }
);


// Newest and oldest interview history.

interviewSessionSchema.index(
  {
    userId: 1,
    status: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "history_by_date",
  }
);


// Highest-scoring interviews.

interviewSessionSchema.index(
  {
    userId: 1,
    status: 1,
    overallScore: -1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "history_highest_score",
  }
);


// Lowest-scoring interviews.

interviewSessionSchema.index(
  {
    userId: 1,
    status: 1,
    overallScore: 1,
    createdAt: -1,
    _id: -1,
  },
  {
    name: "history_lowest_score",
  }
);


// ==========================================
// EXPORT MODEL
// ==========================================

const InterviewSession = mongoose.model(
  "InterviewSession",
  interviewSessionSchema
);

export default InterviewSession;