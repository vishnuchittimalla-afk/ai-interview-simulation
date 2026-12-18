
import { useEffect, useRef, useState } from "react";

import "./Interview.css";

import {
  getQuestions,
  getAssessment,
} from "../services/interviewApi";


function Interview({ settings, onBack, onSubmit }) {

  const [answer, setAnswer] = useState("");

  const [questions, setQuestions] = useState([]);

  const [loading, setLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  const [questionError, setQuestionError] = useState("");

  const [assessmentError, setAssessmentError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const submissionLock = useRef(false);


  // ==========================================
  // LOAD INTERVIEW QUESTIONS
  // ==========================================

  useEffect(() => {

    const controller = new AbortController();

    async function loadQuestions() {

      try {
        setLoading(true);
        setQuestionError("");

        const backendQuestions = await getQuestions(
          settings.role,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setQuestions(backendQuestions);
        }

      } catch (error) {

        if (!controller.signal.aborted) {
          setQuestionError(
            error.message || "Could not load questions."
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }
    }

    loadQuestions();

    return () => controller.abort();

  }, [settings.role, reloadKey]);


  // Currently assess one question per attempt
  const question = questions[0];


  // ==========================================
  // SUBMIT ANSWER
  // ==========================================

  async function handleSubmit() {

    if (
      submissionLock.current ||
      !answer.trim() ||
      !question
    ) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);
    setAssessmentError("");

    try {

      const assessment = await getAssessment(
        settings,
        question,
        answer.trim()
      );

      onSubmit(assessment);

    } catch (error) {

      setAssessmentError(
        error.message || "Could not assess your answer."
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
          QUESTION 1 OF 1
        </p>

        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: "100%" }}
          ></div>
        </div>

        <div className="interview-details">
          <span>{settings.role}</span>
          <span>{settings.difficulty}</span>
        </div>


        {loading && (
          <p className="api-status" role="status">
            Loading question from backend...
          </p>
        )}


        {questionError && (
          <>
            <p className="api-error" role="alert">
              {questionError}
            </p>

            <button
              className="submit-button"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Retry loading questions
            </button>
          </>
        )}


        {!loading && !questionError && question && (
          <>

            <h2>{question}</h2>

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

                <div className="assessment-spinner"></div>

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
              <p className="api-error" role="alert">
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
