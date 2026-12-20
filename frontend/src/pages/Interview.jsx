import { useRef, useState } from "react";

import "./Interview.css";

import {
  getAssessment,
  createSession,
} from "../services/interviewApi";


function Interview({ settings, onBack, onSubmit }) {

  // ==========================================
  // INTERVIEW STATE
  // ==========================================

  const [currentQuestionIndex, setCurrentQuestionIndex] =
    useState(0);

  const [answer, setAnswer] = useState("");

  const [assessments, setAssessments] = useState([]);

  const [submitting, setSubmitting] = useState(false);

  const [savingSession, setSavingSession] =
    useState(false);

  const [assessmentError, setAssessmentError] =
    useState("");

  const [sessionError, setSessionError] =
    useState("");

  const [pendingSession, setPendingSession] =
    useState(null);

  const [sessionStartTime] = useState(
    () => Date.now()
  );


  // ==========================================
  // REQUEST LOCKS
  // ==========================================

  const submissionLock = useRef(false);

  const sessionLock = useRef(false);


  // ==========================================
  // INTERVIEW DETAILS
  // ==========================================

  const questions = settings.questions ?? [];

  const totalQuestions = questions.length;

  const currentQuestion =
    questions[currentQuestionIndex];

  const answeredCount = assessments.length;

  const isLastQuestion =
    currentQuestionIndex === totalQuestions - 1;

  const interviewCompleted =
    totalQuestions > 0 &&
    answeredCount === totalQuestions;

  const progress =
    totalQuestions > 0
      ? (answeredCount / totalQuestions) * 100
      : 0;

  const isBusy = submitting || savingSession;


  // ==========================================
  // BACK NAVIGATION
  // ==========================================

  function handleBack() {

    if (
      submissionLock.current ||
      sessionLock.current
    ) {
      return;
    }

    if (
      assessments.length > 0 ||
      answer.trim()
    ) {

      const confirmed = window.confirm(
        "Leave this interview? Unsaved session progress will be lost. Previously saved individual assessments will remain in the database."
      );

      if (!confirmed) {
        return;
      }
    }

    onBack();
  }


  // ==========================================
  // BUILD SESSION REQUEST
  // ==========================================

  function buildSessionPayload(
    completedAssessments
  ) {

    const durationSeconds = Math.floor(
      (Date.now() - sessionStartTime) / 1000
    );

    return {

      role: settings.role,

      skills: [...settings.skills],

      difficulty: settings.difficulty,

      questionCount: totalQuestions,

      durationSeconds,

      attempts: completedAssessments.map(
        (assessment) => ({

          attemptId: assessment.id,

          questionId: assessment.questionId,

          skill: assessment.skill,
        })
      ),
    };
  }


  // ==========================================
  // SAVE COMPLETED SESSION
  // ==========================================

  async function saveCompletedSession(
    sessionPayload
  ) {

    if (
      sessionLock.current ||
      !sessionPayload
    ) {
      return;
    }

    sessionLock.current = true;

    setSavingSession(true);

    setSessionError("");

    let savedSession;

    try {

      savedSession = await createSession(
        sessionPayload
      );

    } catch (error) {

      setSessionError(
        error.message ||
        "Could not save the interview session."
      );

      return;

    } finally {

      sessionLock.current = false;

      setSavingSession(false);
    }

    // The backend has successfully saved
    // and returned the complete session.

    setPendingSession(null);

    onSubmit(savedSession);
  }


  // ==========================================
  // RETRY SESSION SAVING
  // ==========================================

  async function handleRetrySession() {

    if (
      !pendingSession ||
      submissionLock.current ||
      sessionLock.current
    ) {
      return;
    }

    await saveCompletedSession(
      pendingSession
    );
  }


  // ==========================================
  // SUBMIT INDIVIDUAL ANSWER
  // ==========================================

  async function handleSubmit() {

    if (
      submissionLock.current ||
      sessionLock.current ||
      interviewCompleted ||
      !answer.trim() ||
      !currentQuestion
    ) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    setAssessmentError("");

    const submittedAnswer = answer.trim();

    let assessment;

    try {

      // Assess and save individual answer.

      assessment = await getAssessment(
        settings,
        currentQuestion.question,
        submittedAnswer
      );

    } catch (error) {

      setAssessmentError(
        error.message ||
        "Could not assess your answer. Please try again."
      );

      return;

    } finally {

      submissionLock.current = false;

      setSubmitting(false);
    }


    // ========================================
    // COLLECT COMPLETED ASSESSMENT
    // ========================================

    const completedAssessment = {

      ...assessment,

      questionId: currentQuestion.id,

      skill: currentQuestion.skill,

      answer: submittedAnswer,
    };

    const updatedAssessments = [

      ...assessments,

      completedAssessment,
    ];

    setAssessments(updatedAssessments);

    setAnswer("");


    // ========================================
    // MOVE TO NEXT QUESTION
    // ========================================

    if (!isLastQuestion) {

      setCurrentQuestionIndex(
        (previousIndex) => previousIndex + 1
      );

      return;
    }


    // ========================================
    // FINAL QUESTION COMPLETED
    // ========================================

    const sessionPayload = buildSessionPayload(
      updatedAssessments
    );

    // Preserve the exact payload for retries.

    setPendingSession(sessionPayload);

    // Save the completed session.

    await saveCompletedSession(
      sessionPayload
    );
  }


  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <main className="interview-page">

      <section className="interview-container">

        {/* BACK BUTTON */}

        <button
          className="back-button"
          onClick={handleBack}
          disabled={isBusy}
        >
          ← Change interview settings
        </button>


        {/* INTERVIEW PROGRESS */}

        <div className="interview-progress-heading">

          <p className="interview-label">

            {interviewCompleted
              ? "INTERVIEW COMPLETED"
              : totalQuestions > 0
                ? `QUESTION ${currentQuestionIndex + 1} OF ${totalQuestions}`
                : "INTERVIEW"}

          </p>

          <span className="progress-percentage">

            {Math.round(progress)}% completed

          </span>

        </div>


        <div
          className="progress-bar"
          role="progressbar"
          aria-label="Interview completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >

          <div
            className="progress-fill"
            style={{
              width: `${progress}%`,
            }}
          />

        </div>


        <p className="completed-count">

          {answeredCount} of {totalQuestions} questions answered

        </p>


        {/* INTERVIEW CONFIGURATION */}

        <div className="interview-details">

          <span>{settings.role}</span>

          <span>{settings.difficulty}</span>

          {!interviewCompleted && currentQuestion && (

            <span>{currentQuestion.skill}</span>

          )}

        </div>


        {/* MISSING QUESTIONS */}

        {!currentQuestion && !interviewCompleted && (

          <p
            className="api-error"
            role="alert"
          >

            No interview questions are available.
            Return to setup and generate a new interview.

          </p>

        )}


        {/* ACTIVE INTERVIEW QUESTION */}

        {currentQuestion && !interviewCompleted && (

          <>

            <h2>
              {currentQuestion.question}
            </h2>

            <p className="question-help">

              Write your answer below. Explain your
              understanding clearly and include examples
              where appropriate.

            </p>


            <textarea
              value={answer}
              onChange={(event) =>
                setAnswer(event.target.value)
              }
              placeholder="Type your answer here..."
              rows="8"
              maxLength={10000}
              disabled={isBusy}
              aria-label="Your interview answer"
            />


            <div className="answer-footer">

              <span>

                {answer.length} / 10000 characters

              </span>


              <button
                className="submit-button"
                onClick={handleSubmit}
                disabled={
                  !answer.trim() ||
                  isBusy
                }
              >

                {submitting
                  ? "Assessing your answer..."
                  : isLastQuestion
                    ? "Finish Interview →"
                    : "Submit & Next Question →"}

              </button>

            </div>


            {/* AI ASSESSMENT LOADING */}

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

                  </p>

                </div>

              </div>

            )}


            {/* INDIVIDUAL ASSESSMENT ERROR */}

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


        {/* COMPLETED INTERVIEW */}

        {interviewCompleted && (

          <div className="session-completion">

            <div className="completion-icon">

              ✓

            </div>

            <h2>All questions completed!</h2>

            <p>

              You have successfully completed all
              {" "}
              {totalQuestions}
              {" "}
              interview questions.

            </p>


            {/* SESSION SAVING */}

            {savingSession && (

              <div
                className="assessment-loading"
                role="status"
                aria-live="polite"
              >

                <div className="assessment-spinner" />

                <div>

                  <strong>

                    Saving your interview session

                  </strong>

                  <p>

                    Calculating your overall performance
                    and preparing your results.

                  </p>

                </div>

              </div>

            )}


            {/* SESSION SAVING ERROR */}

            {sessionError && (

              <div
                className="session-save-error"
                role="alert"
              >

                <strong>

                  Your interview could not be saved.

                </strong>

                <p>{sessionError}</p>

                <p>

                  Your individual answers have already
                  been assessed. You do not need to
                  answer the questions again.

                </p>

                <button
                  className="submit-button"
                  onClick={handleRetrySession}
                  disabled={
                    isBusy ||
                    !pendingSession
                  }
                >

                  Retry Saving Session

                </button>

              </div>

            )}

          </div>

        )}

      </section>

    </main>
  );
}

export default Interview;