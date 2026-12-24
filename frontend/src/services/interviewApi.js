const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:3000")
).replace(/\/+$/, "");

// ==========================================
// COMMON RESPONSE HANDLER
// ==========================================

async function handleResponse(response) {
  let data;
  try {
    data = await response.json();
  } catch {
    const error = new Error(
      "The server returned an invalid response."
    );
    error.status = response.status;
    throw error;
  }if (response.status === 429) {
  const retryAfter = response.headers.get("Retry-After");

  const message =
    data?.message ||
    "Too many requests. Please try again later.";

  const error = new Error(
    retryAfter && /^\d+$/.test(retryAfter)
      ? `${message} Retry in ${retryAfter} seconds.`
      : message
  );

  error.status = 429;

  throw error;
}
  if (!response.ok) {
    const error = new Error(
      data?.message ||
      "The request could not be completed."
    );
    error.status = response.status;
    throw error;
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
        credentials:"include",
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
    { signal, credentials: "include" }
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

    135000,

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
        credentials:"include",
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

// ==========================================
// GET INTERVIEW HISTORY
// ==========================================

export async function getInterviewHistory(
  options = {},
  signal
) {
  const {
    page = 1,
    limit = 10,
    role,
    difficulty,
    skill,
    sort = "newest",
  } = options;

  const params = new URLSearchParams();

  params.set("page", String(page));

  params.set("limit", String(limit));

  params.set("sort", sort);

  if (role) {
    params.set("role", role);
  }

  if (difficulty) {
    params.set("difficulty", difficulty);
  }

  if (skill) {
    params.set("skill", skill);
  }

  let response;

  try {
    const timeoutSignal =
      AbortSignal.timeout(30000);

    const requestSignal = signal
      ? AbortSignal.any([
          signal,
          timeoutSignal,
        ])
      : timeoutSignal;

    response = await fetch(
      `${API_BASE_URL}/api/sessions?${params.toString()}`,
      {
        method: "GET",

        credentials: "include",

        signal: requestSignal,
      }
    );

  } catch (error) {
    // Allow the calling component to handle
    // intentional request cancellation.

    if (signal?.aborted) {
      throw error;
    }

    if (error.name === "TimeoutError") {
      throw new Error(
        "History retrieval timed out. Please try again.",
        {cause:error}
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Could not connect to the backend server.",
        {cause:error}
      );
    }

    throw error;
  }

  if (response.status === 401) {
    const error = new Error(
      "Your login session is no longer valid. Please log in again."
    );

    error.status = 401;

    throw error;
  }

  return handleResponse(response);
}

// ==========================================
// GET PERFORMANCE ANALYTICS
// ==========================================

export async function getPerformanceAnalytics(signal) {
  let response;

  try {
    const timeoutSignal =
      AbortSignal.timeout(30000);

    const requestSignal = signal
      ? AbortSignal.any([
          signal,
          timeoutSignal,
        ])
      : timeoutSignal;

    response = await fetch(
      `${API_BASE_URL}/api/analytics`,
      {
        method: "GET",
        credentials: "include",
        signal: requestSignal,
      }
    );

  } catch (error) {
    // Intentional component cancellation.
    if (signal?.aborted) {
      throw error;
    }

    if (error.name === "TimeoutError") {
      throw new Error(
        "Analytics retrieval timed out. Please try again.",
        {cause:error}
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Could not connect to the backend server.",
        {cause:error}
      );
    }

    throw error;
  }

  return handleResponse(response);
}