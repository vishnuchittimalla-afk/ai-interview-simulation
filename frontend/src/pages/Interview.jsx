import { useEffect, useState } from "react";
import "./Interview.css";
import { getQuestions } from "../services/interviewApi";

function Interview({ settings, onBack, onSubmit }) {
  const [answer, setAnswer] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadQuestions() {
      try {
        setLoading(true);
        setError("");

        const backendQuestions = await getQuestions(settings.role);

        setQuestions(backendQuestions);
      } catch {
        setError("Could not load questions. Please check that the backend is running.");
      } finally {
        setLoading(false);
      }
    }

    loadQuestions();
  }, [settings.role]);

  const question = questions[0];

  return (
    <main className="interview-page">
      <section className="interview-container">
        <button className="back-button" onClick={onBack}>
          ← Change interview settings
        </button>

        <p className="interview-label">QUESTION 1 OF 5</p>

        <div className="progress-bar">
          <div className="progress-fill"></div>
        </div>

        <div className="interview-details">
          <span>{settings.role}</span>
          <span>{settings.difficulty}</span>
        </div>

        {loading && <p className="api-status">Loading question from backend...</p>}

        {error && <p className="api-error">{error}</p>}

        {!loading && !error && (
          <>
            <h2>{question}</h2>

            <p className="question-help">
              Write your answer below. Try to explain your answer clearly with
              an example where possible.
            </p>

            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Type your answer here..."
              rows="8"
            />

            <div className="answer-footer">
              <span>{answer.length} characters</span>

              <button
                className="submit-button"
                disabled={!answer.trim()}
                onClick={() => onSubmit(answer)}
              >
                Submit Answer →
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

export default Interview;