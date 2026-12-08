const API_BASE_URL = "http://localhost:3000";

export async function getQuestions(role) {
  const response = await fetch(
    `${API_BASE_URL}/api/questions?role=${encodeURIComponent(role)}`
  );

  if (!response.ok) {
    throw new Error("Could not load interview questions.");
  }

  const data = await response.json();

  return data.questions;
}

export async function getAssessment(settings, answer) {
  const response = await fetch(`${API_BASE_URL}/api/assessments`, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify({
      role: settings.role,
      difficulty: settings.difficulty,
      answer,
    }),
  });

  if (!response.ok) {
    throw new Error("Could not assess the answer.");
  }

  return response.json();
}