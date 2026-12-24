import { useState } from "react";

import "./Results.css";

import {
  getPerformanceLevel,
  formatScore,
  formatDuration,
  formatDate,
} from "../utils/resultUtils";


// ==========================================
// METRIC CONFIGURATION
// ==========================================

const METRICS = [
  {
    key: "correctness",
    label: "Correctness",
    weight: 35,
    description:
      "Technical accuracy of your responses.",
  },
  {
    key: "relevance",
    label: "Relevance",
    weight: 25,
    description:
      "How closely your answers address the questions.",
  },
  {
    key: "clarity",
    label: "Clarity",
    weight: 20,
    description:
      "How clearly and logically you communicate.",
  },
  {
    key: "completeness",
    label: "Completeness",
    weight: 20,
    description:
      "How thoroughly you cover the required concepts.",
  },
];


// ==========================================
// CIRCULAR SCORE COMPONENT
// ==========================================

function ScoreCircle({ score }) {

  const performance = getPerformanceLevel(score);

  const safeScore = Math.max(
    0,
    Math.min(100, score)
  );

  return (

    <div
      className="result-score-circle"
      style={{
        "--score-color": performance.color,
        "--score-progress": `${safeScore}%`,
      }}
      role="img"
      aria-label={`Overall interview score: ${formatScore(score)} out of 100`}
    >

      <div className="result-score-circle-inner">

        <strong>
          {formatScore(score)}
        </strong>

        <span>out of 100</span>

      </div>

    </div>
  );
}


// ==========================================
// SCORE BAR COMPONENT
// ==========================================

function ScoreBar({ label, score }) {

  const hasScore =
    typeof score === "number" &&
    Number.isFinite(score);

  const safeScore = hasScore
    ? Math.max(0, Math.min(100, score))
    : 0;

  const color = hasScore
    ? getPerformanceLevel(score).color
    : "#cbd5e1";

  return (

    <div className="result-score-bar">

      <div className="result-score-bar-heading">

        <span>{label}</span>

        <strong>
          {hasScore
            ? `${formatScore(score)}/100`
            : "Not assessed"}
        </strong>

      </div>

      <div
        className="result-score-track"
        role={hasScore ? "progressbar" : undefined}
        aria-label={label}
        aria-valuemin={hasScore ? 0 : undefined}
        aria-valuemax={hasScore ? 100 : undefined}
        aria-valuenow={hasScore ? safeScore : undefined}
      >

        <div
          className="result-score-fill"
          style={{
            width: `${safeScore}%`,
            backgroundColor: color,
          }}
        />

      </div>

    </div>
  );
}


// ==========================================
// QUESTION ANALYSIS CARD
// ==========================================

function QuestionCard({
  assessment,
  expanded,
  onToggle,
}) {

  const performance = getPerformanceLevel(
    assessment.overallScore
  );

  const strengths = assessment.strengths ?? [];

  const suggestions = assessment.suggestions ?? [];

  const contentId =
    `question-analysis-${assessment.questionId}`;

  return (

    <article className="result-question-card">

      {/* QUESTION HEADER */}

      <button
        type="button"
        className="result-question-toggle"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={contentId}
      >

        <div className="result-question-title">

          <span className="result-question-number">

            Question {assessment.questionId}

          </span>

          <span className="result-skill-tag">

            {assessment.skill}

          </span>

          <h3>{assessment.question}</h3>

        </div>


        <div className="result-question-score">

          <strong
            style={{
              color: performance.color,
            }}
          >

            {formatScore(assessment.overallScore)}

          </strong>

          <span>/100</span>

          <span
            className="result-expand-icon"
            aria-hidden="true"
          >

            {expanded ? "−" : "+"}

          </span>

        </div>

      </button>


      {/* EXPANDED QUESTION DETAILS */}

      <div
        id={contentId}
        hidden={!expanded}
      >

        <div className="result-question-body">

          {/* CANDIDATE ANSWER */}

          <div className="result-answer-section">

            <h4>Your Answer</h4>

            <p className="result-answer-text">

              {assessment.answer}

            </p>

            <span className="result-muted-text">

              {assessment.wordCount} words

            </span>

          </div>


          {/* INDIVIDUAL METRICS */}

          <div className="result-question-metrics">

            {METRICS.map((metric) => (

              <ScoreBar
                key={metric.key}
                label={metric.label}
                score={
                  assessment.scores?.[metric.key]
                }
              />

            ))}

          </div>


          {/* AI FEEDBACK */}

          <div className="result-feedback-box">

            <h4>AI Assessment Feedback</h4>

            <p>{assessment.feedback}</p>

          </div>


          {/* STRENGTHS AND SUGGESTIONS */}

          <div className="result-feedback-grid">

            <div className="result-strengths-box">

              <h4>Strengths</h4>

              {strengths.length > 0 ? (

                <ul>

                  {strengths.map((strength, index) => (

                    <li key={index}>

                      {strength}

                    </li>

                  ))}

                </ul>

              ) : (

                <p>

                  No specific strengths were identified
                  in this response.

                </p>

              )}

            </div>


            <div className="result-suggestions-box">

              <h4>Areas for Improvement</h4>

              {suggestions.length > 0 ? (

                <ul>

                  {suggestions.map((suggestion, index) => (

                    <li key={index}>

                      {suggestion}

                    </li>

                  ))}

                </ul>

              ) : (

                <p>

                  No improvement suggestions available.

                </p>

              )}

            </div>

          </div>

        </div>

      </div>

    </article>
  );
}


// ==========================================
// MAIN RESULTS COMPONENT
// ==========================================

function Results({ session, onRestart , restartLabel = "Start New Interview", }) {

  const [expandedQuestions, setExpandedQuestions] =
    useState([]);


  // ========================================
  // MISSING SESSION HANDLING
  // ========================================

  if (!session) {

    return (

      <main className="results-page">

        <section className="results-container">

          <div className="result-section">

            <h2>No interview results available</h2>

            <p>

              Complete an interview to view your
              performance report.

            </p>

            <button
              className="result-primary-button"
              onClick={onRestart}
            >

              Start Interview

            </button>

          </div>

        </section>

      </main>
    );
  }


  // ========================================
  // SESSION DATA
  // ========================================

  const performance = getPerformanceLevel(
    session.overallScore
  );

  const assessments = session.assessments ?? [];

  const skills = session.skills ?? [];

  const skillPerformance =
    session.skillPerformance ?? [];


  // ========================================
  // EXPAND OR COLLAPSE QUESTION
  // ========================================

  function toggleQuestion(questionId) {

    setExpandedQuestions((previousQuestions) => {

      if (previousQuestions.includes(questionId)) {

        return previousQuestions.filter(
          (id) => id !== questionId
        );
      }

      return [
        ...previousQuestions,
        questionId,
      ];
    });
  }


  // ========================================
  // EXPAND ALL QUESTIONS
  // ========================================

  function expandAllQuestions() {

    setExpandedQuestions(
      assessments.map(
        (assessment) => assessment.questionId
      )
    );
  }


  // ========================================
  // COLLAPSE ALL QUESTIONS
  // ========================================

  function collapseAllQuestions() {

    setExpandedQuestions([]);
  }


  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <main className="results-page">

      <div className="results-container">


        {/* PAGE HEADER */}

        <header className="results-header">

          <div>

            <span className="results-eyebrow">

              INTERVIEW PERFORMANCE REPORT

            </span>

            <h1>Your Interview Results</h1>

            <p>

              Review your performance, identify knowledge
              gaps and improve your interview skills.

            </p>

          </div>

          <span className="result-completed-badge">

            ✓ Interview Completed

          </span>

        </header>


        {/* OVERALL PERFORMANCE */}

        <section className="result-section result-overview">

          <div className="result-overall-score">

            <h2>Overall Score</h2>

            <ScoreCircle
              score={session.overallScore}
            />

            <span
              className="result-performance-badge"
              style={{
                color: performance.color,
                borderColor: performance.color,
              }}
            >

              {performance.label}

            </span>

          </div>


          <div className="result-overview-details">

            <h2>{session.role}</h2>

            <p className="result-performance-description">

              {performance.description}

            </p>


            <div className="result-stat-grid">

              <div className="result-stat">

                <span>Difficulty</span>

                <strong>

                  {session.difficulty}

                </strong>

              </div>


              <div className="result-stat">

                <span>Questions Answered</span>

                <strong>

                  {session.answeredCount}
                  {" / "}
                  {session.questionCount}

                </strong>

              </div>


              <div className="result-stat">

                <span>Interview Duration</span>

                <strong>

                  {formatDuration(
                    session.durationSeconds
                  )}

                </strong>

              </div>


              <div className="result-stat">

                <span>Selected Skills</span>

                <strong>

                  {skills.length}

                </strong>

              </div>

            </div>


            <div className="result-skill-tags">

              {skills.map((skill) => (

                <span
                  key={skill}
                  className="result-skill-tag"
                >

                  {skill}

                </span>

              ))}

            </div>

          </div>

        </section>


        {/* ASSESSMENT METRICS */}

        <section className="result-section">

          <div className="result-section-heading">

            <h2>Assessment Metrics</h2>

            <p>

              Average performance across all interview
              questions.

            </p>

          </div>


          <div className="result-metrics-grid">

            {METRICS.map((metric) => (

              <div
                key={metric.key}
                className="result-metric-card"
              >

                <div className="result-metric-heading">

                  <h3>{metric.label}</h3>

                  <span>

                    Weight: {metric.weight}%

                  </span>

                </div>

                <strong className="result-metric-value">

                  {formatScore(
                    session.averageScores?.[metric.key]
                  )}

                  <small>/100</small>

                </strong>

                <p>{metric.description}</p>

                <ScoreBar
                  label={metric.label}
                  score={
                    session.averageScores?.[metric.key]
                  }
                />

              </div>

            ))}

          </div>

        </section>


        {/* SKILL-WISE PERFORMANCE */}

        <section className="result-section">

          <div className="result-section-heading">

            <h2>Skill-wise Performance</h2>

            <p>

              Identify your strongest skills and areas
              that require additional practice.

            </p>

          </div>


          <div className="result-skill-performance">

            {skillPerformance.map((item) => (

              <div
                className="result-skill-row"
                key={item.skill}
              >

                <div className="result-skill-row-heading">

                  <strong>{item.skill}</strong>

                  <span>

                    {item.questionCount}
                    {" "}
                    {item.questionCount === 1
                      ? "question"
                      : "questions"}

                  </span>

                </div>

                <ScoreBar
                  label={`${item.skill} performance`}
                  score={item.averageScore}
                />

              </div>

            ))}

          </div>

        </section>


        {/* QUESTION-WISE ANALYSIS */}

        <section className="result-section">

          <div className="result-section-heading">

            <h2>Question-wise Analysis</h2>

            <p>

              Expand each question to review your answer,
              individual scores and AI-generated feedback.

            </p>

          </div>


          <div className="result-analysis-controls">

            <button
              type="button"
              className="result-secondary-button"
              onClick={expandAllQuestions}
            >

              Expand All

            </button>

            <button
              type="button"
              className="result-secondary-button"
              onClick={collapseAllQuestions}
            >

              Collapse All

            </button>

          </div>


          <div className="result-question-list">

            {assessments.map((assessment) => (

              <QuestionCard
                key={assessment.id}
                assessment={assessment}
                expanded={
                  expandedQuestions.includes(
                    assessment.questionId
                  )
                }
                onToggle={() =>
                  toggleQuestion(
                    assessment.questionId
                  )
                }
              />

            ))}

          </div>

        </section>


        {/* SESSION INFORMATION */}

        <section className="result-section">

          <div className="result-section-heading">

            <h2>Session Information</h2>

            <p>

              Your completed interview has been saved
              successfully.

            </p>

          </div>


          <div className="result-session-info">

            <div>

              <span>Session ID</span>

              <strong>

                {session.id ?? "Unavailable"}

              </strong>

            </div>

            <div>

              <span>Completed At</span>

              <strong>

                {formatDate(session.completedAt)}

              </strong>

            </div>

            <div>

              <span>Session Version</span>

              <strong>

                {session.sessionVersion ?? "Unavailable"}

              </strong>

            </div>

            <div>

              <span>Status</span>

              <strong>

                {session.status}

              </strong>

            </div>

          </div>

        </section>


        {/* ASSESSMENT DISCLAIMER */}

        <p className="result-disclaimer">

          AI-generated assessments are intended for
          interview practice and learning. Scores may vary
          and do not guarantee performance in an actual
          recruitment interview.

        </p>


        {/* RESTART INTERVIEW */}

        <div className="result-footer">

          <button
            className="result-primary-button"
            onClick={onRestart}
          >

            {restartLabel}

          </button>

        </div>

      </div>

    </main>
  );
}

export default Results;