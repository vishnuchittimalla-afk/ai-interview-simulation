
import "./Results.css";


const SCORE_PARAMETERS = [
  {
    key: "correctness",
    label: "Technical Correctness",
    weight: 35,
    description: "Technical accuracy and understanding.",
  },
  {
    key: "relevance",
    label: "Relevance",
    weight: 25,
    description: "How directly your answer addresses the question.",
  },
  {
    key: "clarity",
    label: "Clarity",
    weight: 20,
    description: "How clearly you communicate your ideas.",
  },
  {
    key: "completeness",
    label: "Completeness",
    weight: 20,
    description: "Coverage of important concepts and details.",
  },
];


function getPerformanceLabel(score) {

  if (score >= 90) return "Excellent performance";

  if (score >= 75) return "Strong performance";

  if (score >= 60) return "Good effort";

  if (score >= 40) return "Needs improvement";

  return "Keep practicing";
}


function getScoreClass(score) {

  if (score >= 75) return "score-high";

  if (score >= 40) return "score-medium";

  return "score-low";
}


function Results({ assessment, onRestart }) {

  if (!assessment) {
    return (
      <main className="results-page">

        <section className="results-container">

          <p className="api-error">
            No assessment is available.
          </p>

          <button
            className="restart-button"
            onClick={onRestart}
          >
            Return to home
          </button>

        </section>

      </main>
    );
  }


  const overallScore = assessment.overallScore;

  const strengths = assessment.strengths || [];

  const suggestions =
    assessment.suggestions ||
    (assessment.suggestion
      ? [assessment.suggestion]
      : []);


  return (
    <main className="results-page">

      <section className="results-container">

        <p className="results-label">
          INTERVIEW FEEDBACK
        </p>

        <h2>
          {getPerformanceLabel(overallScore)}!
        </h2>

        <p className="results-description">
          Here is your AI-generated assessment for the{" "}
          <strong>{assessment.role}</strong> interview.
        </p>


        {/* Interview metadata */}

        <div className="result-meta">

          <span>{assessment.difficulty}</span>

          <span>{assessment.wordCount} words</span>

        </div>


        {/* Interview question */}

        {assessment.question && (
          <div className="question-summary">

            <h3>Interview question</h3>

            <p>{assessment.question}</p>

          </div>
        )}


        {/* Overall score */}

        <div
          className={
            `overall-score ${getScoreClass(overallScore)}`
          }
        >

          <div>

            <span>Overall score</span>

            <p>{getPerformanceLabel(overallScore)}</p>

          </div>

          <strong>{overallScore}/100</strong>

        </div>


        {/* Individual assessment scores */}

        <h3 className="section-heading">
          Score breakdown
        </h3>

        <div className="score-grid">

          {SCORE_PARAMETERS.map((parameter) => {

            const score =
              assessment.scores?.[parameter.key];

            const available =
              typeof score === "number" &&
              Number.isFinite(score);

            return (
              <article
                className="score-card"
                key={parameter.key}
              >

                <div className="score-card-header">

                  <span>{parameter.label}</span>

                  <small>
                    {parameter.weight}% weight
                  </small>

                </div>

                <strong
                  className={
                    available ? getScoreClass(score) : ""
                  }
                >
                  {available ? `${score}/100` : "N/A"}
                </strong>

                {available && (
                  <div
                    className="score-track"
                    role="progressbar"
                    aria-label={parameter.label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={score}
                  >

                    <div
                      className={
                        `score-bar ${getScoreClass(score)}`
                      }
                      style={{ width: `${score}%` }}
                    ></div>

                  </div>
                )}

                <p>{parameter.description}</p>

              </article>
            );
          })}

        </div>


        {/* Strengths */}

        <div className="feedback-box strengths-box">

          <h3>Your strengths</h3>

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


        {/* Improvement suggestions */}

        <div className="feedback-box suggestions-box">

          <h3>Areas for improvement</h3>

          {suggestions.length > 0 ? (

            <ul>
              {suggestions.map((suggestion, index) => (
                <li key={index}>
                  {suggestion}
                </li>
              ))}
            </ul>

          ) : (

            <p>No suggestions are available.</p>

          )}

        </div>


        {/* Detailed AI feedback */}

        <div className="feedback-box ai-feedback-box">

          <h3>Detailed AI feedback</h3>

          <p>
            {assessment.feedback ||
              "No detailed feedback is available."}
          </p>

        </div>


        <p className="assessment-disclaimer">
          This assessment is AI-generated and should
          be used as a practice guide, not as a
          definitive measure of interview ability.
        </p>


        {assessment.assessmentVersion && (
          <p className="assessment-version">
            Assessment engine v{assessment.assessmentVersion}
          </p>
        )}


        <button
          className="restart-button"
          onClick={onRestart}
        >
          Start another interview
        </button>

      </section>

    </main>
  );
}

export default Results;
