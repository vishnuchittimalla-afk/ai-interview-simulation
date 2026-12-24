
import {
  formatScore,
  METRIC_LABELS,
  METRIC_RECOMMENDATIONS,
} from "../../utils/analyticsUtils";

export default function PerformanceInsights({
  insights,
}) {
  const strongestSkill =
    insights?.strongestSkill;

  const weakestSkill =
    insights?.weakestSkill;

  const weakestMetric =
    insights?.weakestMetric;

  return (
    <section className="analytics-panel">
      <div className="analytics-panel-heading">
        <h2>Performance Insights</h2>

        <p>
          Identify strengths and areas that may
          benefit from additional practice.
        </p>
      </div>

      <div className="analytics-insights-grid">
        <article className="analytics-insight-card strength">
          <span className="analytics-insight-icon">
            📈
          </span>

          <h3>Strongest Assessed Skill</h3>

          {strongestSkill ? (
            <>
              <h4>{strongestSkill.skill}</h4>

              <strong className="analytics-insight-score">
                {formatScore(
                  strongestSkill.averageScore
                )}/100
              </strong>

              <p>
                Based on{" "}
                {strongestSkill.totalQuestions}{" "}
                assessed questions.
              </p>
            </>
          ) : (
            <p>
              Complete at least three questions
              in a skill to unlock this insight.
            </p>
          )}
        </article>

        <article className="analytics-insight-card improvement">
          <span className="analytics-insight-icon">
            🎯
          </span>

          <h3>Skill to Prioritize</h3>

          {weakestSkill ? (
            <>
              <h4>{weakestSkill.skill}</h4>

              <strong className="analytics-insight-score">
                {formatScore(
                  weakestSkill.averageScore
                )}/100
              </strong>

              <p>
                Based on{" "}
                {weakestSkill.totalQuestions}{" "}
                assessed questions.
              </p>
            </>
          ) : (
            <p>
              Practice at least two skills with
              three assessed questions each to
              enable skill comparison.
            </p>
          )}
        </article>
      </div>

      {weakestMetric && (
        <div className="analytics-recommendation">
          <h3>
            Assessment Focus:{" "}
            {METRIC_LABELS[
              weakestMetric.metric
            ] ?? weakestMetric.metric}
          </h3>

          <p>
            Average score:{" "}
            <strong>
              {formatScore(
                weakestMetric.averageScore
              )}/100
            </strong>
          </p>

          <p>
            {METRIC_RECOMMENDATIONS[
              weakestMetric.metric
            ] ??
              "Review your previous assessment feedback."}
          </p>
        </div>
      )}

      <p className="analytics-chart-note">
        These insights are based on AI-assessed
        practice responses and are not a
        standardized measure of technical ability.
      </p>
    </section>
  );
}
