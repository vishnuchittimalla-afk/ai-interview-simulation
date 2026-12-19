import { useRef, useState } from "react";

import "./Interview.css";

import {
  getAssessment,
} from "../services/interviewApi";


function Interview({ settings, onBack, onSubmit }) {

  // ==========================================
  // INTERVIEW STATE
  // ==========================================

  const [answer, setAnswer] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const [assessmentError, setAssessmentError] =
    useState("");

  const submissionLock = useRef(false);

  // ==========================================
  // GENERATED QUESTIONS
  // ==========================================

  const questions = settings.questions ?? [];

  // Phase 4.7 integration test:
  // Assess the first generated question.

  const currentQuestion = questions[0];

  // ==========================================
  // SUBMIT ANSWER
  // ==========================================

  async function handleSubmit() {

    if (
      submissionLock.current ||
      !answer.trim() ||
      !currentQuestion
    ) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    setAssessmentError("");

    try {

      const assessment = await getAssessment(
        settings,
        currentQuestion.question,
        answer.trim()
      );

      onSubmit(assessment);

    } catch (error) {

      setAssessmentError(
        error.message ||
        "Could not assess your answer."
      );

    } finally {

      submissionLock.current = false;

      setSubmitting(false);
    }
  }

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <main className="interview-page">

      <section className="interview-container">

        <button
          className="back-button"
          onClick={onBack}
          disabled={submitting}
        >
          ← Change interview settings
        </button>

        <p className="interview-label">
          AI-GENERATED QUESTION — PREVIEW
        </p>

        <div className="interview-details">

          <span>{settings.role}</span>

          <span>{settings.difficulty}</span>

          {currentQuestion && (
            <span>{currentQuestion.skill}</span>
          )}

        </div>

        {!currentQuestion && (

          <p
            className="api-error"
            role="alert"
          >
            No interview questions are available.
            Return to setup and generate a new interview.
          </p>

        )}

        {currentQuestion && (

          <>

            <p className="question-help">
              {questions.length} questions generated.
              Currently previewing the first question.
            </p>

            <h2>
              {currentQuestion.question}
            </h2>

            <p className="question-help">
              Write your answer below. Try to explain
              your answer clearly with an example
              where possible.
            </p>

            <textarea
              value={answer}
              onChange={(event) =>
                setAnswer(event.target.value)
              }
              placeholder="Type your answer here..."
              rows="8"
              maxLength={10000}
              disabled={submitting}
              aria-label="Your interview answer"
            />

            <div className="answer-footer">

              <span>
                {answer.length} / 10000 characters
              </span>

              <button
                className="submit-button"
                disabled={
                  !answer.trim() ||
                  submitting
                }
                onClick={handleSubmit}
              >

                {submitting
                  ? "Assessing your answer..."
                  : "Submit Answer →"}

              </button>

            </div>

            {submitting && (

              <div
                className="assessment-loading"
                role="status"
                aria-live="polite"
              >

                <div className="assessment-spinner" />

                <div>

                  <strong>
                    AI is evaluating your response
                  </strong>

                  <p>
                    Analyzing correctness, relevance,
                    clarity and completeness.
                    Please wait.
                  </p>

                </div>

              </div>

            )}

            {assessmentError && (

              <p
                className="api-error"
                role="alert"
              >
                {assessmentError}
              </p>

            )}

          </>

        )}

      </section>

    </main>
  );
}

export default Interview;