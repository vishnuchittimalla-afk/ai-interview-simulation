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
// REUSABLE POST REQUEST
// ==========================================

async function postRequest(
  endpoint,
  payload,
  timeout,
  operation
) {
  try {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(payload),

        signal: AbortSignal.timeout(timeout),
      }
    );

    return await handleResponse(response);

  } catch (error) {

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new Error(
        `${operation} timed out. Please try again.`,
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

// ==========================================
// LEGACY QUESTION ENDPOINT
// ==========================================

export async function getQuestions(role, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/questions?role=${encodeURIComponent(role)}`,
    { signal }
  );

  const data = await handleResponse(response);

  if (
    !Array.isArray(data.questions) ||
    data.questions.length === 0
  ) {
    throw new Error(
      "No interview questions are available."
    );
  }

  return data.questions;
}

// ==========================================
// AI QUESTION GENERATION
// ==========================================

export async function generateQuestions(settings) {

  const data = await postRequest(
    "/api/questions/generate",

    {
      role: settings.role,
      skills: settings.skills,
      difficulty: settings.difficulty,
      question_count: settings.questionCount,
    },

    135000,

    "Question generation"
  );

  // Validate the generated question list

  if (
    !Array.isArray(data.questions) ||
    data.questions.length !== settings.questionCount ||
    data.questions.some(
      (item, index) =>
        !item ||
        item.id !== index + 1 ||
        !settings.skills.includes(item.skill) ||
        typeof item.question !== "string" ||
        !item.question.trim()
    )
  ) {
    throw new Error(
      "The server returned invalid interview questions."
    );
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

  return postRequest(
    "/api/assessments",

    {
      role: settings.role,
      difficulty: settings.difficulty,
      question,
      answer,
    },

    120000,

    "Answer assessment"
  );
}

// ==========================================
// CREATE INTERVIEW SESSION
// ==========================================

export async function createSession(sessionData) {

  return postRequest(
    "/api/sessions",
    sessionData,
    30000,
    "Interview session saving"
  );
}


// ==========================================
// RETRIEVE INTERVIEW SESSION
// ==========================================

export async function getSessionById(sessionId) {

  let response;

  try {

    response = await fetch(
      `${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: "GET",

        signal: AbortSignal.timeout(30000),
      }
    );

  } catch (error) {

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new Error(
        "Session retrieval timed out. Please try again.",
        { cause: error }
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Could not connect to the backend server.",
        { cause: error }
      );
    }

    throw error;
  }

  return handleResponse(response);
}