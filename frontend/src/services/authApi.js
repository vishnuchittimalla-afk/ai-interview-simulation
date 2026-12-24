const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:3000")
).replace(/\/+$/, "");


// ==========================================
// API ERROR
// ==========================================

export class AuthApiError extends Error {
  constructor(message, status) {
    super(message);

    this.name = "AuthApiError";
    this.status = status;
  }
}


// ==========================================
// AUTHENTICATION REQUEST UTILITY
// ==========================================

async function authRequest(
  endpoint,
  method = "GET",
  body
) {
  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method,

        credentials: "include",

        headers:
          body !== undefined
            ? {
                "Content-Type": "application/json",
              }
            : undefined,

        body:
          body !== undefined
            ? JSON.stringify(body)
            : undefined,

        signal: AbortSignal.timeout(30000),
      }
    );

  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new AuthApiError(
        "Request timed out. Please try again.",
        0
      );
    }

    if (error instanceof TypeError) {
      throw new AuthApiError(
        "Could not connect to the backend server.",
        0
      );
    }

    throw error;
  }


  let data;

  try {
    data = await response.json();
  } catch {
    throw new AuthApiError(
      "The server returned an invalid response.",
      response.status
    );
  }


  if (!response.ok) {
    throw new AuthApiError(
      data.message || "Authentication request failed.",
      response.status
    );
  }

  return data;
}


// ==========================================
// REGISTER
// ==========================================

export function registerAccount(userData) {
  return authRequest(
    "/api/auth/register",
    "POST",
    userData
  );
}


// ==========================================
// LOGIN
// ==========================================

export function loginAccount(credentials) {
  return authRequest(
    "/api/auth/login",
    "POST",
    credentials
  );
}


// ==========================================
// CURRENT USER
// ==========================================

export function getCurrentUser() {
  return authRequest("/api/auth/me");
}


// ==========================================
// LOGOUT
// ==========================================

export function logoutAccount() {
  return authRequest(
    "/api/auth/logout",
    "POST"
  );
}