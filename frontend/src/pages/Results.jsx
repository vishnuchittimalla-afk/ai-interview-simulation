import { useEffect, useState } from "react";
import "./Results.css";
import { getAssessment } from "../services/interviewApi";

function Results({ settings, answer, onRestart }) {
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadAssessment() {
      try {
        setLoading(true);
        setError("");

        const assessmentData = await getAssessment(settings, answer);

        setAssessment(assessmentData);
      } catch{
        setError(
          "Could not assess your answer. Please check that the backend is running."
        );
      } finally {
        setLoading(false);
      }
    }

    loadAssessment();
  }, [settings, answer]);

  if (loading) {
    return (
      <main className="results-page">
        <section className="results-container">
          <p className="api-status">Assessing your answer...</p>
        </section>
      </main>
    );
  }

  if (error) {
    return (
      <main className="results-page">
        <section className="results-container">
          <p className="api-error">{error}</p>

          <button className="restart-button" onClick={onRestart}>
            Return to home
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="results-page">
      <section className="results-container">
        <p className="results-label">INTERVIEW FEEDBACK</p>

        <h2>Good effort!</h2>

        <p className="results-description">
          Here is your assessment for the{" "}
          <strong>{assessment.role}</strong> interview.
        </p>

        <div className="overall-score">
          <span>Overall score</span>
          <strong>{assessment.overallScore}/100</strong>
        </div>

        <div className="score-grid">
          <article className="score-card">
            <span>Clarity</span>
            <strong>{assessment.scores.clarity}/100</strong>
            <p>How clearly you explain your ideas.</p>
          </article>

          <article className="score-card">
            <span>Relevance</span>
            <strong>{assessment.scores.relevance}/100</strong>
            <p>How well the answer matches the question.</p>
          </article>

          <article className="score-card">
            <span>Completeness</span>
            <strong>{assessment.scores.completeness}/100</strong>
            <p>Whether the answer includes enough detail.</p>
          </article>
        </div>

        <div className="feedback-box">
          <h3>Improvement suggestion</h3>

          <p>
            You wrote {assessment.wordCount} words.{" "}
            {assessment.suggestion}
          </p>
        </div>

        <button className="restart-button" onClick={onRestart}>
          Start another interview
        </button>
      </section>
    </main>
  );
}

export default Results;