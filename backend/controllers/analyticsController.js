
import InterviewSession from "../models/InterviewSession.js";

// ==========================================
// DEFAULT ANALYTICS FOR NEW USERS
// ==========================================

function createEmptySummary() {
  return {
    totalInterviews: 0,
    averageScore: null,
    bestScore: null,
    lowestScore: null,
    totalQuestionsAnswered: 0,
    totalDurationSeconds: 0,
    averageDurationSeconds: null,
  };
}

function createEmptyAverageScores() {
  return {
    clarity: null,
    relevance: null,
    correctness: null,
    completeness: null,
  };
}

// ==========================================
// GENERATE PERFORMANCE INSIGHTS
// ==========================================

function generateInsights(skillPerformance, averageScores) {
  // Require at least 3 assessed questions before
  // identifying a strongest or weakest skill.

  const eligibleSkills = skillPerformance.filter(
    (skill) => skill.totalQuestions >= 3
  );

  const sortedSkills = [...eligibleSkills].sort(
    (first, second) =>
      second.averageScore - first.averageScore
  );

  const strongestSkill = sortedSkills[0] ?? null;

  const weakestSkill =
    sortedSkills.length >= 2
      ? sortedSkills[sortedSkills.length - 1]
      : null;

  const metrics = Object.entries(averageScores)
    .filter(([, score]) => Number.isFinite(score))
    .map(([metric, averageScore]) => ({
      metric,
      averageScore,
    }))
    .sort(
      (first, second) =>
        first.averageScore - second.averageScore
    );

  return {
    strongestSkill: strongestSkill
      ? {
          skill: strongestSkill.skill,
          averageScore: strongestSkill.averageScore,
          totalQuestions: strongestSkill.totalQuestions,
        }
      : null,

    weakestSkill: weakestSkill
      ? {
          skill: weakestSkill.skill,
          averageScore: weakestSkill.averageScore,
          totalQuestions: weakestSkill.totalQuestions,
        }
      : null,

    weakestMetric: metrics[0] ?? null,
  };
}

// ==========================================
// GET USER PERFORMANCE ANALYTICS
// ==========================================

export async function getPerformanceAnalytics(
  request,
  response
) {
  try {
    const userId = request.user._id;

    const pipeline = [
      // ====================================
      // STAGE 1: USER OWNERSHIP
      // ====================================

      {
        $match: {
          userId,
          status: "completed",
        },
      },

      // ====================================
      // STAGE 2: MULTIPLE ANALYTICS PIPELINES
      // ====================================

      {
        $facet: {
          // --------------------------------
          // SUMMARY STATISTICS
          // --------------------------------

          summary: [
            {
              $group: {
                _id: null,

                totalInterviews: {
                  $sum: 1,
                },

                averageScore: {
                  $avg: "$overallScore",
                },

                bestScore: {
                  $max: "$overallScore",
                },

                lowestScore: {
                  $min: "$overallScore",
                },

                totalQuestionsAnswered: {
                  $sum: "$answeredCount",
                },

                totalDurationSeconds: {
                  $sum: "$durationSeconds",
                },

                averageDurationSeconds: {
                  $avg: "$durationSeconds",
                },
              },
            },

            {
              $project: {
                _id: 0,

                totalInterviews: 1,

                averageScore: {
                  $round: ["$averageScore", 2],
                },

                bestScore: 1,
                lowestScore: 1,
                totalQuestionsAnswered: 1,
                totalDurationSeconds: 1,

                averageDurationSeconds: {
                  $round: ["$averageDurationSeconds", 0],
                },
              },
            },
          ],

          // --------------------------------
          // QUESTION-WEIGHTED METRIC AVERAGES
          // --------------------------------

          averageScores: [
            {
              $group: {
                _id: null,

                totalQuestions: {
                  $sum: "$answeredCount",
                },

                clarityTotal: {
                  $sum: {
                    $multiply: [
                      "$averageScores.clarity",
                      "$answeredCount",
                    ],
                  },
                },

                relevanceTotal: {
                  $sum: {
                    $multiply: [
                      "$averageScores.relevance",
                      "$answeredCount",
                    ],
                  },
                },

                correctnessTotal: {
                  $sum: {
                    $multiply: [
                      "$averageScores.correctness",
                      "$answeredCount",
                    ],
                  },
                },

                completenessTotal: {
                  $sum: {
                    $multiply: [
                      "$averageScores.completeness",
                      "$answeredCount",
                    ],
                  },
                },
              },
            },

            {
              $match: {
                totalQuestions: {
                  $gt: 0,
                },
              },
            },

            {
              $project: {
                _id: 0,

                clarity: {
                  $round: [
                    {
                      $divide: [
                        "$clarityTotal",
                        "$totalQuestions",
                      ],
                    },
                    2,
                  ],
                },

                relevance: {
                  $round: [
                    {
                      $divide: [
                        "$relevanceTotal",
                        "$totalQuestions",
                      ],
                    },
                    2,
                  ],
                },

                correctness: {
                  $round: [
                    {
                      $divide: [
                        "$correctnessTotal",
                        "$totalQuestions",
                      ],
                    },
                    2,
                  ],
                },

                completeness: {
                  $round: [
                    {
                      $divide: [
                        "$completenessTotal",
                        "$totalQuestions",
                      ],
                    },
                    2,
                  ],
                },
              },
            },
          ],

          // --------------------------------
          // PERFORMANCE TREND
          // --------------------------------

          performanceTrend: [
            {
              $sort: {
                completedAt: -1,
                _id: -1,
              },
            },

            {
              $limit: 20,
            },

            {
              $sort: {
                completedAt: 1,
                _id: 1,
              },
            },

            {
              $project: {
                _id: 0,

                id: {
                  $toString: "$_id",
                },

                role: 1,
                difficulty: 1,

                score: "$overallScore",

                completedAt: 1,
              },
            },
          ],

          // --------------------------------
          // SKILL-WISE PERFORMANCE
          // --------------------------------

          skillPerformance: [
            {
              $unwind: "$skillPerformance",
            },

            {
              $match: {
                "skillPerformance.questionCount": {
                  $gt: 0,
                },

                "skillPerformance.averageScore": {
                  $type: "number",
                  $gte: 0,
                  $lte: 100,
                },
              },
            },

            {
              $group: {
                _id: "$skillPerformance.skill",

                totalQuestions: {
                  $sum:
                    "$skillPerformance.questionCount",
                },

                totalInterviews: {
                  $sum: 1,
                },

                weightedScoreTotal: {
                  $sum: {
                    $multiply: [
                      "$skillPerformance.averageScore",
                      "$skillPerformance.questionCount",
                    ],
                  },
                },
              },
            },

            {
              $project: {
                _id: 0,

                skill: "$_id",

                totalQuestions: 1,
                totalInterviews: 1,

                averageScore: {
                  $round: [
                    {
                      $divide: [
                        "$weightedScoreTotal",
                        "$totalQuestions",
                      ],
                    },
                    2,
                  ],
                },
              },
            },

            {
              $sort: {
                averageScore: -1,
                skill: 1,
              },
            },
          ],

          // --------------------------------
          // DIFFICULTY-WISE PERFORMANCE
          // --------------------------------

          difficultyPerformance: [
            {
              $group: {
                _id: "$difficulty",

                totalInterviews: {
                  $sum: 1,
                },

                averageScore: {
                  $avg: "$overallScore",
                },
              },
            },

            {
              $project: {
                _id: 0,

                difficulty: "$_id",

                totalInterviews: 1,

                averageScore: {
                  $round: ["$averageScore", 2],
                },
              },
            },

            {
              $sort: {
                difficulty: 1,
              },
            },
          ],

          // --------------------------------
          // ROLE-WISE PERFORMANCE
          // --------------------------------

          rolePerformance: [
            {
              $group: {
                _id: "$role",

                totalInterviews: {
                  $sum: 1,
                },

                averageScore: {
                  $avg: "$overallScore",
                },
              },
            },

            {
              $project: {
                _id: 0,

                role: "$_id",

                totalInterviews: 1,

                averageScore: {
                  $round: ["$averageScore", 2],
                },
              },
            },

            {
              $sort: {
                totalInterviews: -1,
                role: 1,
              },
            },
          ],
        },
      },
    ];

    // ======================================
    // EXECUTE AGGREGATION
    // ======================================

    const [analytics] =
      await InterviewSession.aggregate(pipeline)
        .option({
          maxTimeMS: 15000,
        });

    // ======================================
    // HANDLE EMPTY DATABASE RESULTS
    // ======================================

    const summary =
      analytics?.summary?.[0] ??
      createEmptySummary();

    const averageScores =
      analytics?.averageScores?.[0] ??
      createEmptyAverageScores();

    const performanceTrend =
      analytics?.performanceTrend ?? [];

    const skillPerformance =
      analytics?.skillPerformance ?? [];

    const difficultyPerformance =
      analytics?.difficultyPerformance ?? [];

    const rolePerformance =
      analytics?.rolePerformance ?? [];

    // ======================================
    // GENERATE INSIGHTS
    // ======================================

    const insights = generateInsights(
      skillPerformance,
      averageScores
    );

    // ======================================
    // RETURN ANALYTICS
    // ======================================

    response.set("Cache-Control", "no-store");

    return response.status(200).json({
      summary,
      averageScores,
      performanceTrend,
      skillPerformance,
      difficultyPerformance,
      rolePerformance,
      insights,
    });

  } catch (error) {
    console.error(
      "Performance analytics retrieval failed:",
      {
        name: error.name,
        message: error.message,
        code: error.code,
      }
    );

    if (error.code === 50) {
      return response.status(503).json({
        message:
          "Analytics calculation timed out. Please try again.",
      });
    }

    return response.status(500).json({
      message:
        "Could not retrieve performance analytics.",
    });
  }
}
