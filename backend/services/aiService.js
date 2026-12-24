
export class AIServiceError extends Error {
  constructor(message, statusCode = 502) {
    super(message);

    this.name = "AIServiceError";
    this.statusCode = statusCode;
  }
}


// ==========================================
// REUSABLE AI SERVICE REQUEST
// ==========================================

export async function callAIService(endpoint, payload) {
  const serviceKey = process.env.AI_SERVICE_KEY;

if (
  typeof serviceKey !== "string" ||
  Buffer.byteLength(serviceKey, "utf8") < 32
) {
  throw new AIServiceError(
    "AI service configuration is invalid.",
    503
  );
}
  const baseUrl = (
    process.env.AI_SERVICE_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  const timeout = Number(
    process.env.AI_SERVICE_TIMEOUT_MS || 120000
  );

  if (!Number.isSafeInteger(timeout) || timeout <= 0) {
    throw new AIServiceError(
      "Invalid AI service timeout configuration.",
      500
    );
  }

  const startTime = Date.now();

  try {
    console.log(`Calling AI service: ${endpoint}`);

    const aiResponse = await fetch(
      `${baseUrl}${endpoint}`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "X-Internal-API-Key": serviceKey,
        },

        body: JSON.stringify(payload),

        signal: AbortSignal.timeout(timeout),
      }
    );

    if (!aiResponse.ok) {
      console.error(
        `AI service returned status ${aiResponse.status}`
      );

      if (
        aiResponse.status === 400 ||
        aiResponse.status === 422
      ) {
        throw new AIServiceError(
          "Invalid request sent to the AI service.",
          400
        );
      }

      if (aiResponse.status === 504) {
        throw new AIServiceError(
          "AI service timed out. Please try again.",
          504
        );
      }

      if (aiResponse.status === 503) {
        throw new AIServiceError(
          "AI service is temporarily unavailable.",
          503
        );
      }

      throw new AIServiceError(
        "The AI service could not process the request.",
        502
      );
    }

    const result = await aiResponse.json();

    console.log(
      `AI service completed ${endpoint} in ${
        Date.now() - startTime
      } ms`
    );

    return result;

  } catch (error) {

    if (error instanceof AIServiceError) {
      throw error;
    }

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new AIServiceError(
        "AI service request timed out. Please try again.",
        504
      );
    }

    console.error(
      "AI service communication failed:",
      error.message
    );

    throw new AIServiceError(
      "Could not communicate with the AI service.",
      502
    );
  }
}


// ==========================================
// GENERATE INTERVIEW QUESTIONS
// ==========================================

export function generateQuestions(configuration) {
  return callAIService(
    "/generate-questions",
    configuration
  );
}


// ==========================================
// ASSESS INTERVIEW ANSWER
// ==========================================

export function assessAnswer(interviewData) {
  return callAIService(
    "/assess",
    interviewData
  );
}
