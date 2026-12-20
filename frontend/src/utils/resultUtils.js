// ==========================================
// PERFORMANCE CLASSIFICATION
// ==========================================

export function getPerformanceLevel(score) {

  if (score >= 85) {
    return {
      label: "Excellent",
      color: "#198754",
      description:
        "Strong performance across the assessed interview questions.",
    };
  }

  if (score >= 70) {
    return {
      label: "Good",
      color: "#2563eb",
      description:
        "Good performance with opportunities for further improvement.",
    };
  }

  if (score >= 50) {
    return {
      label: "Average",
      color: "#ca8a04",
      description:
        "You demonstrated some understanding, but several areas need improvement.",
    };
  }

  if (score >= 30) {
    return {
      label: "Needs Improvement",
      color: "#ea580c",
      description:
        "Focus on strengthening your technical fundamentals and answer quality.",
    };
  }

  return {
    label: "Poor",
    color: "#dc2626",
    description:
      "Review the feedback and practise the assessed concepts before your next interview.",
  };
}


// ==========================================
// FORMAT SCORE
// ==========================================

export function formatScore(score) {

  if (
    typeof score !== "number" ||
    !Number.isFinite(score)
  ) {
    return "N/A";
  }

  return Number(score.toFixed(2)).toString();
}


// ==========================================
// FORMAT INTERVIEW DURATION
// ==========================================

export function formatDuration(totalSeconds) {

  if (
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return "N/A";
  }

  const seconds = Math.floor(totalSeconds);

  const hours = Math.floor(seconds / 3600);

  const minutes = Math.floor(
    (seconds % 3600) / 60
  );

  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}


// ==========================================
// FORMAT COMPLETION DATE
// ==========================================

export function formatDate(dateValue) {

  if (!dateValue) {
    return "Unavailable";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}