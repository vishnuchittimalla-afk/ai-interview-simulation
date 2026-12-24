
import {
  formatScore,
  formatDuration,
} from "../../utils/analyticsUtils";

export default function SummaryCards({
  summary,
  skillCount,
}) {
  const cards = [
    {
      icon: "📋",
      label: "Total Interviews",
      value: summary.totalInterviews,
      description: "Completed practice sessions",
    },
    {
      icon: "🎯",
      label: "Average Score",
      value: formatScore(summary.averageScore),
      description: "Across all interviews",
    },
    {
      icon: "🏆",
      label: "Best Score",
      value: formatScore(summary.bestScore),
      description: "Highest interview score",
    },
    {
      icon: "💬",
      label: "Questions Answered",
      value: summary.totalQuestionsAnswered,
      description: "Total assessed responses",
    },
    {
      icon: "⏱️",
      label: "Total Practice Time",
      value: formatDuration(
        summary.totalDurationSeconds
      ),
      description: "Recorded interview duration",
    },
    {
      icon: "📚",
      label: "Skills Assessed",
      value: skillCount,
      description: "Distinct assessed skills",
    },
  ];

  return (
    <div className="analytics-summary-grid">
      {cards.map((card) => (
        <article
          className="analytics-stat-card"
          key={card.label}
        >
          <div className="analytics-stat-header">
            <span>{card.label}</span>

            <span
              className="analytics-stat-icon"
              aria-hidden="true"
            >
              {card.icon}
            </span>
          </div>

          <h3>{card.value}</h3>

          <p>{card.description}</p>
        </article>
      ))}
    </div>
  );
}
