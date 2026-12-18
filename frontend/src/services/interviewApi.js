
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");


// ==========================================
// COMMON RESPONSE HANDLER
// ==========================================

async function handleResponse(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message ||
      `Request failed with status ${response.status}.`
    );
  }

  if (!data) {
    throw new Error("Invalid response from the server.");
  }

  return data;
}


// ==========================================
// GET INTERVIEW QUESTIONS
// ==========================================

export async function getQuestions(role, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/questions?role=${encodeURIComponent(role)}`,
    {
      signal,
    }
  );

  const data = await handleResponse(response);

  if (
    !Array.isArray(data.questions) ||
    data.questions.length === 0
  ) {
    throw new Error("No interview questions are available.");
  }

  return data.questions;
}


// ==========================================
// SUBMIT ANSWER FOR ASSESSMENT
// ==========================================

export async function getAssessment(
  settings,
  question,
  answer
) {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/assessments`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          role: settings.role,
          difficulty: settings.difficulty,
          question,
          answer,
        }),

        signal: AbortSignal.timeout(120000),
      }
    );

    return await handleResponse(response);

  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new Error(
        "The assessment timed out. Please try again.",
        { cause: error }
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Could not connect to the backend. Please check your connection.",
        { cause: error }
      );
    }

    throw error;
  }
}
