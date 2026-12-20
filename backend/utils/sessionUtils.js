// ==========================================
// ROUND TO TWO DECIMAL PLACES
// ==========================================

function roundScore(value) {
  return Math.round(value * 100) / 100;
}

// ==========================================
// CALCULATE AVERAGE
// ==========================================

function calculateAverage(values) {

  if (values.length === 0) {
    return null;
  }

  const total = values.reduce(
    (sum, value) => sum + value,
    0
  );

  return roundScore(total / values.length);
}

// ==========================================
// VALIDATE DATABASE SCORES
// ==========================================

function isValidScore(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

// ==========================================
// CALCULATE SESSION PERFORMANCE
// ==========================================

export function calculateSessionPerformance(
  skills,
  assessments
) {

  if (
    !Array.isArray(assessments) ||
    assessments.length === 0
  ) {
    throw new Error(
      "Cannot calculate an empty interview session."
    );
  }

  // Validate all stored assessment scores.

  for (const assessment of assessments) {

    if (
      !isValidScore(assessment.overallScore) ||
      !isValidScore(assessment.scores?.clarity) ||
      !isValidScore(assessment.scores?.relevance) ||
      !isValidScore(assessment.scores?.correctness) ||
      !isValidScore(assessment.scores?.completeness)
    ) {
      throw new Error(
        "An assessment contains invalid or incomplete scores."
      );
    }
  }

  // ========================================
  // OVERALL SCORE
  // ========================================

  const overallScore = calculateAverage(
    assessments.map(
      (assessment) => assessment.overallScore
    )
  );

  // ========================================
  // AVERAGE METRIC SCORES
  // ========================================

  const averageScores = {

    clarity: calculateAverage(
      assessments.map(
        (assessment) => assessment.scores.clarity
      )
    ),

    relevance: calculateAverage(
      assessments.map(
        (assessment) => assessment.scores.relevance
      )
    ),

    correctness: calculateAverage(
      assessments.map(
        (assessment) => assessment.scores.correctness
      )
    ),

    completeness: calculateAverage(
      assessments.map(
        (assessment) => assessment.scores.completeness
      )
    ),
  };

  // ========================================
  // SKILL-WISE PERFORMANCE
  // ========================================

  const skillPerformance = skills.map((skill) => {

    const matchingAssessments = assessments.filter(
      (assessment) => assessment.skill === skill
    );

    return {

      skill,

      questionCount: matchingAssessments.length,

      averageScore: calculateAverage(
        matchingAssessments.map(
          (assessment) => assessment.overallScore
        )
      ),
    };
  });

  return {
    overallScore,
    averageScores,
    skillPerformance,
  };
}