
export function formatScore(score) {
  if (!Number.isFinite(score)) {
    return "—";
  }

  return Number(score.toFixed(2)).toString();
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }

  const totalSeconds = Math.floor(seconds);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

export function formatShortDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function getScoreColor(score) {
  if (!Number.isFinite(score)) {
    return "#94a3b8";
  }

  if (score >= 85) return "#15803d";
  if (score >= 70) return "#2563eb";
  if (score >= 50) return "#d97706";
  if (score >= 30) return "#ea580c";

  return "#dc2626";
}

export const METRIC_LABELS = {
  clarity: "Clarity",
  relevance: "Relevance",
  correctness: "Correctness",
  completeness: "Completeness",
};

export const METRIC_RECOMMENDATIONS = {
  clarity:
    "Practice organizing your answers into clear definitions, explanations and examples.",

  relevance:
    "Focus on answering the exact question before introducing additional information.",

  correctness:
    "Revise the underlying technical concepts and verify your understanding with practical examples.",

  completeness:
    "Cover all parts of the question and include important details, examples and trade-offs.",
};
