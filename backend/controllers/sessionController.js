import mongoose from "mongoose";

import InterviewAttempt from "../models/InterviewAttempt.js";

import InterviewSession from "../models/InterviewSession.js";

import {
  calculateSessionPerformance,
} from "../utils/sessionUtils.js";

// ==========================================
// CONSTANTS
// ==========================================

const ALLOWED_DIFFICULTIES = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

const ALLOWED_QUESTION_COUNTS = [3, 5, 10];

// ==========================================
// FORMAT SESSION RESPONSE
// ==========================================

function formatSessionResponse(session) {

  return {

    id: session._id.toString(),

    role: session.role,

    skills: session.skills,

    difficulty: session.difficulty,

    questionCount: session.questionCount,

    answeredCount: session.answeredCount,

    status: session.status,

    overallScore: session.overallScore,

    averageScores: session.averageScores,

    skillPerformance: session.skillPerformance,

    durationSeconds: session.durationSeconds,

    sessionVersion: session.sessionVersion,

    completedAt: session.completedAt,

    createdAt: session.createdAt,

    assessments: session.attempts.map((item) => {

      const attempt = item.attemptId;

      return {

        id: attempt._id.toString(),

        questionId: item.questionId,

        skill: item.skill,

        question: attempt.question,

        answer: attempt.answer,

        wordCount: attempt.wordCount,

        overallScore: attempt.overallScore,

        scores: attempt.scores,

        strengths: attempt.strengths,

        suggestions: attempt.suggestions,

        feedback: attempt.feedback,

        assessmentVersion: attempt.assessmentVersion,

        createdAt: attempt.createdAt,
      };
    }),
  };
}
// ==========================================
// CHECK WHETHER A SESSION REQUEST IS A RETRY
// ==========================================

function isSameSession(session, configuration) {

  if (
    session.role !== configuration.role ||
    session.difficulty !== configuration.difficulty ||
    session.questionCount !== configuration.questionCount ||
    session.durationSeconds !== configuration.durationSeconds
  ) {
    return false;
  }

  const storedSkills = [...session.skills].sort();

  const requestedSkills = [...configuration.skills].sort();

  if (
    JSON.stringify(storedSkills) !==
    JSON.stringify(requestedSkills)
  ) {
    return false;
  }

  const storedAttempts = session.attempts
    .map((item) => ({

      attemptId: item.attemptId.toString(),

      questionId: item.questionId,

      skill: item.skill,
    }))
    .sort(
      (first, second) =>
        first.questionId - second.questionId
    );

  const requestedAttempts = [...configuration.attempts]
    .sort(
      (first, second) =>
        first.questionId - second.questionId
    );

  return (
    JSON.stringify(storedAttempts) ===
    JSON.stringify(requestedAttempts)
  );
}

// ==========================================
// CREATE INTERVIEW SESSION
// ==========================================

export async function createSession(request, response) {

  try {
    const userId = request.user._id;
    const {
      role,
      skills,
      difficulty,
      questionCount,
      durationSeconds,
      attempts,
    } = request.body ?? {};

    // ======================================
    // 1. VALIDATE ROLE
    // ======================================

    if (
      typeof role !== "string" ||
      role.trim().length < 2 ||
      role.trim().length > 100
    ) {
      return response.status(400).json({
        message: "Invalid interview role.",
      });
    }

    // ======================================
    // 2. VALIDATE SKILLS
    // ======================================

    if (
      !Array.isArray(skills) ||
      skills.length < 1 ||
      skills.length > 5 ||
      skills.some(
        (skill) =>
          typeof skill !== "string" ||
          skill.trim().length < 1 ||
          skill.trim().length > 80
      )
    ) {
      return response.status(400).json({
        message: "Select between 1 and 5 valid skills.",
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

    if (uniqueSkills.size !== normalizedSkills.length) {

      return response.status(400).json({
        message: "Duplicate skills are not allowed.",
      });
    }

    // ======================================
    // 3. VALIDATE DIFFICULTY
    // ======================================

    if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {

      return response.status(400).json({
        message: "Invalid interview difficulty.",
      });
    }

    // ======================================
    // 4. VALIDATE QUESTION COUNT
    // ======================================

    if (
      !ALLOWED_QUESTION_COUNTS.includes(questionCount)
    ) {
      return response.status(400).json({
        message: "Question count must be 3, 5 or 10.",
      });
    }

    // ======================================
    // 5. VALIDATE DURATION
    // ======================================

    if (
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 0 ||
      durationSeconds > 86400
    ) {
      return response.status(400).json({
        message: "Invalid interview duration.",
      });
    }

    // ======================================
    // 6. VALIDATE ATTEMPT COUNT
    // ======================================

    if (
      !Array.isArray(attempts) ||
      attempts.length !== questionCount
    ) {
      return response.status(400).json({
        message:
          "All interview questions must be answered.",
      });
    }

    // ======================================
    // 7. VALIDATE INDIVIDUAL REFERENCES
    // ======================================

    const attemptIds = [];

    const questionIds = new Set();

    const normalizedAttempts = [];

    for (const item of attempts) {

      if (
        !item ||
        typeof item.attemptId !== "string" ||
        !mongoose.isObjectIdOrHexString(item.attemptId)
      ) {
        return response.status(400).json({
          message: "Invalid assessment ID.",
        });
      }

      if (
        !Number.isInteger(item.questionId) ||
        item.questionId < 1 ||
        item.questionId > questionCount ||
        questionIds.has(item.questionId)
      ) {
        return response.status(400).json({
          message: "Invalid or duplicate question ID.",
        });
      }

      if (
        typeof item.skill !== "string" ||
        !normalizedSkills.includes(item.skill.trim())
      ) {
        return response.status(400).json({
          message: "Invalid assessment skill.",
        });
      }

      const normalizedId =
        item.attemptId.toLowerCase();

      attemptIds.push(normalizedId);

      questionIds.add(item.questionId);

      normalizedAttempts.push({
        attemptId: normalizedId,
        questionId: item.questionId,
        skill: item.skill.trim(),
      });
    }

    // Reject repeated assessment references.

    if (
      new Set(attemptIds).size !== attemptIds.length
    ) {
      return response.status(400).json({
        message: "Duplicate assessments are not allowed.",
      });
    }

    // Preserve original question order.

    normalizedAttempts.sort(
      (first, second) =>
        first.questionId - second.questionId
    );

    // ======================================
    // 8. CHECK EXISTING SESSIONS
    // ======================================

   const existingSession =
  await InterviewSession.findOne({
    userId,
    "attempts.attemptId": {
      $in: attemptIds,
    },
  });

if (existingSession) {

  const sameSession = isSameSession(
    existingSession,
    {
      role: role.trim(),

      skills: normalizedSkills,

      difficulty,

      questionCount,

      durationSeconds,

      attempts: normalizedAttempts,
    }
  );

  if (sameSession) {

    await existingSession.populate({
     path: "attempts.attemptId",
     match:{
      userId,
     },}
    );

    if (
      existingSession.attempts.some(
        (item) => !item.attemptId
      )
    ) {
      return response.status(500).json({
        message:
          "The session contains missing assessment records.",
      });
    }

    console.log(
      "Returning existing interview session:",
      existingSession._id.toString()
    );

    return response.status(200).json(
      formatSessionResponse(existingSession)
    );
  }

  return response.status(409).json({
    message:
      "One or more assessments already belong to another interview session.",
  });
}

    // ======================================
    // 9. RETRIEVE DATABASE ASSESSMENTS
    // ======================================

    const storedAssessments =
      await InterviewAttempt.find({
        _id: {
          $in: attemptIds,
        },
        userId,
      }).lean();

    if (
      storedAssessments.length !== questionCount
    ) {
      return response.status(404).json({
        message:
          "One or more assessment records were not found.",
      });
    }

    // ======================================
    // 10. MAP ASSESSMENTS BY ID
    // ======================================

    const assessmentMap = new Map(

      storedAssessments.map((assessment) => [

        assessment._id.toString(),

        assessment,
      ])
    );

    // ======================================
    // 11. VALIDATE ASSESSMENT CONFIGURATION
    // ======================================

    const enrichedAssessments = [];

    for (const item of normalizedAttempts) {

      const assessment = assessmentMap.get(
        item.attemptId
      );

      if (
        assessment.role !== role.trim() ||
        assessment.difficulty !== difficulty
      ) {
        return response.status(400).json({
          message:
            "Assessment configuration does not match the interview.",
        });
      }

      enrichedAssessments.push({

        ...assessment,

        questionId: item.questionId,

        skill: item.skill,
      });
    }

    // ======================================
    // 12. CALCULATE AUTHORITATIVE SCORES
    // ======================================

    const performance =
      calculateSessionPerformance(
        normalizedSkills,
        enrichedAssessments
      );

    // ======================================
    // 13. SAVE INTERVIEW SESSION
    // ======================================

    const session = await InterviewSession.create({
      userId,
      role: role.trim(),

      skills: normalizedSkills,

      difficulty,

      questionCount,

      answeredCount: normalizedAttempts.length,

      status: "completed",

      overallScore: performance.overallScore,

      averageScores: performance.averageScores,

      skillPerformance: performance.skillPerformance,

      attempts: normalizedAttempts,

      durationSeconds,

      sessionVersion: "1.0.0",

      completedAt: new Date(),
    });

    // ======================================
    // 14. POPULATE ASSESSMENT REFERENCES
    // ======================================

    await session.populate({

  path: "attempts.attemptId",

  match: {
    userId,
  },
});


if (
  session.attempts.some(
    (item) => !item.attemptId
  )
) {

  return response.status(500).json({

    message:
      "The session contains missing assessment records.",
  });
}

    console.log(
      "Interview session saved:",
      session._id.toString()
    );

    // ======================================
    // 15. RETURN SESSION
    // ======================================

    return response.status(201).json(
      formatSessionResponse(session)
    );

  } catch (error) {

    console.error("SESSION CREATION ERROR");

    console.error("Name:", error.name);

    console.error("Message:", error.message);

    console.error("Code:", error.code);

    // Duplicate database index violation.

    if (error.code === 11000) {

      return response.status(409).json({
        message:
          "An assessment already belongs to another session.",
      });
    }

    if (error.name === "ValidationError") {

      return response.status(400).json({
        message: "Interview session validation failed.",
      });
    }

    return response.status(500).json({
      message: "Could not save the interview session.",
    });
  }
}

// ==========================================
// GET INTERVIEW SESSION BY ID
// ==========================================

// ==========================================
// GET USER-OWNED INTERVIEW SESSION
// ==========================================

export async function getSessionById(
  request,
  response
) {

  try {

    const { id } = request.params;

    const userId = request.user._id;


    // ========================================
    // VALIDATE SESSION ID
    // ========================================

    if (
      !mongoose.isObjectIdOrHexString(id)
    ) {

      return response.status(400).json({

        message: "Invalid interview session ID.",
      });
    }


    // ========================================
    // FIND SESSION BELONGING TO CURRENT USER
    // ========================================

    const session =
      await InterviewSession.findOne({

        _id: id,

        userId,

      }).populate({

        path: "attempts.attemptId",

        match: {
          userId,
        },
      });


    // ========================================
    // SESSION NOT FOUND OR NOT OWNED
    // ========================================

    if (!session) {

      return response.status(404).json({

        message: "Interview session not found.",
      });
    }


    // ========================================
    // VERIFY ASSESSMENT REFERENCES
    // ========================================

    const missingAssessment =
      session.attempts.some(

        (item) => !item.attemptId
      );


    if (missingAssessment) {

      return response.status(500).json({

        message:
          "The session contains missing assessment records.",
      });
    }


    // ========================================
    // RETURN SESSION
    // ========================================

    response.set(
      "Cache-Control",
      "no-store"
    );


    return response.status(200).json(

      formatSessionResponse(session)
    );


  } catch (error) {

    console.error(
      "Session retrieval failed:",
      {
        name: error.name,
        code: error.code,
      }
    );


    return response.status(500).json({

      message:
        "Could not retrieve the interview session.",
    });
  }
}


// ==========================================
// GET USER INTERVIEW HISTORY
// ==========================================

export async function getInterviewHistory(
  request,
  response
) {
  try {
    const userId = request.user._id;

    // ======================================
    // EXTRACT QUERY PARAMETERS
    // ======================================

    const {
      page = "1",
      limit = "10",
      role,
      difficulty,
      skill,
      sort = "newest",
    } = request.query;

    // ======================================
    // VALIDATE PAGINATION
    // ======================================

    if (
      typeof page !== "string" ||
      !/^[1-9]\d*$/.test(page)
    ) {
      return response.status(400).json({
        message:
          "Page must be a positive integer.",
      });
    }

    if (
      typeof limit !== "string" ||
      !/^[1-9]\d*$/.test(limit)
    ) {
      return response.status(400).json({
        message:
          "Limit must be a positive integer.",
      });
    }

    const currentPage = Number(page);

    const pageSize = Number(limit);

    if (
      !Number.isSafeInteger(currentPage) ||
      currentPage > 10000
    ) {
      return response.status(400).json({
        message:
          "Page must be between 1 and 10000.",
      });
    }

    if (
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 50
    ) {
      return response.status(400).json({
        message:
          "Limit must be between 1 and 50.",
      });
    }

    // ======================================
    // BUILD USER-SPECIFIC DATABASE FILTER
    // ======================================

    const filter = {
      userId,
      status: "completed",
    };

    // ======================================
    // ROLE FILTER
    // ======================================

    if (role !== undefined) {
      if (
        typeof role !== "string" ||
        role.trim().length < 2 ||
        role.trim().length > 100
      ) {
        return response.status(400).json({
          message: "Invalid role filter.",
        });
      }

      filter.role = role.trim();
    }

    // ======================================
    // DIFFICULTY FILTER
    // ======================================

    const allowedDifficulties = [
      "Beginner",
      "Intermediate",
      "Advanced",
    ];

    if (difficulty !== undefined) {
      if (
        typeof difficulty !== "string" ||
        !allowedDifficulties.includes(difficulty)
      ) {
        return response.status(400).json({
          message: "Invalid difficulty filter.",
        });
      }

      filter.difficulty = difficulty;
    }

    // ======================================
    // SKILL FILTER
    // ======================================

    if (skill !== undefined) {
      if (
        typeof skill !== "string" ||
        skill.trim().length < 1 ||
        skill.trim().length > 80
      ) {
        return response.status(400).json({
          message: "Invalid skill filter.",
        });
      }

      filter.skills = skill.trim();
    }

    // ======================================
    // SORTING OPTIONS
    // ======================================

    const sortOptions = {
      newest: {
        createdAt: -1,
        _id: -1,
      },

      oldest: {
        createdAt: 1,
        _id: 1,
      },

      highest: {
        overallScore: -1,
        createdAt: -1,
        _id: -1,
      },

      lowest: {
        overallScore: 1,
        createdAt: -1,
        _id: -1,
      },
    };

    if (
      typeof sort !== "string" ||
      !Object.hasOwn(sortOptions, sort)
    ) {
      return response.status(400).json({
        message: "Invalid sorting option.",
      });
    }

    // ======================================
    // CALCULATE PAGINATION OFFSET
    // ======================================

    const skip =
      (currentPage - 1) * pageSize;

    // ======================================
    // RETRIEVE HISTORY AND COUNT
    // ======================================

    const [sessions, totalSessions] =
      await Promise.all([
        InterviewSession.find(filter)

          .select(
            "_id role skills difficulty " +
            "questionCount answeredCount " +
            "overallScore averageScores " +
            "durationSeconds status " +
            "completedAt createdAt"
          )

          .sort(sortOptions[sort])

          .skip(skip)

          .limit(pageSize)

          .lean(),

        InterviewSession.countDocuments(filter),
      ]);

    // ======================================
    // FORMAT HISTORY RECORDS
    // ======================================

    const formattedSessions = sessions.map(
      (session) => ({
        id: session._id.toString(),

        role: session.role,

        skills: session.skills,

        difficulty: session.difficulty,

        questionCount: session.questionCount,

        answeredCount: session.answeredCount,

        overallScore: session.overallScore,

        averageScores: session.averageScores,

        durationSeconds: session.durationSeconds,

        status: session.status,

        completedAt: session.completedAt,

        createdAt: session.createdAt,
      })
    );

    // ======================================
    // CALCULATE PAGINATION METADATA
    // ======================================

    const totalPages = Math.ceil(
      totalSessions / pageSize
    );

    // ======================================
    // RETURN RESPONSE
    // ======================================

    response.set(
      "Cache-Control",
      "no-store"
    );

    return response.status(200).json({
      sessions: formattedSessions,

      pagination: {
        currentPage,

        pageSize,

        totalSessions,

        totalPages,

        hasNextPage:
          currentPage < totalPages,

        hasPreviousPage:
          currentPage > 1,
      },

      filters: {
        role: filter.role ?? null,

        difficulty:
          filter.difficulty ?? null,

        skill: filter.skills ?? null,

        sort,
      },
    });

  } catch (error) {
    console.error(
      "Interview history retrieval failed:",
      {
        name: error.name,
        code: error.code,
      }
    );

    return response.status(500).json({
      message:
        "Could not retrieve interview history.",
    });
  }
}