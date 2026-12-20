// ==========================================
// ROUND NUMBER TO TWO DECIMAL PLACES
// ==========================================

function roundScore(value) {
  return Math.round(value * 100) / 100;
}


// ==========================================
// CALCULATE AVERAGE
// ==========================================

function calculateAverage(values) {

  if (values.length === 0) {
    return 0;
  }

  const total = values.reduce(
    (sum, value) => sum + value,
    0
  );

  return roundScore(total / values.length);
}


// ==========================================
// CALCULATE SKILL-WISE PERFORMANCE
// ==========================================

function calculateSkillPerformance(skills, assessments) {

  return skills.map((skill) => {

    const skillAssessments = assessments.filter(
      (assessment) => assessment.skill === skill
    );

    return {
      skill,

      questionCount: skillAssessments.length,

      averageScore:
        skillAssessments.length > 0
          ? calculateAverage(
              skillAssessments.map(
                (assessment) => assessment.overallScore
              )
            )
          : null,
    };
  });
}


// ==========================================
// BUILD TEMPORARY SESSION RESULT
// ==========================================

export function buildSessionResult(
  settings,
  assessments,
  durationSeconds
) {

  if (
    assessments.length === 0 ||
    assessments.length !== settings.questions.length
  ) {
    throw new Error(
      "Cannot complete an unfinished interview."
    );
  }

  const overallScore = calculateAverage(
    assessments.map(
      (assessment) => assessment.overallScore
    )
  );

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

  const skillPerformance =
    calculateSkillPerformance(
      settings.skills,
      assessments
    );

  return {

    role: settings.role,

    skills: settings.skills,

    difficulty: settings.difficulty,

    questionCount: settings.questions.length,

    answeredCount: assessments.length,

    status: "completed",

    overallScore,

    averageScores,

    skillPerformance,

    assessments,

    durationSeconds,

    completedAt: new Date().toISOString(),
  };
}