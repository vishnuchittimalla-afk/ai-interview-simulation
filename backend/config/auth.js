export const AUTH_COOKIE_NAME ="interviewai_token";
export const JWT_ISSUER ="interviewai";
export const JWT_AUDIENCE ="interviewai-web";
export const JWT_EXPIRATION_SECONDS = 24 * 60 * 60;

export function getJWTSecret() {
  const secret = process.env.JWT_SECRET;
  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret, "utf8") < 32
  ) {
    throw new Error(
      "JWT_SECRET must contain at least 32 bytes."
    );
  }
  return secret;
}

export function getAuthCookieOptions() {
  const isProduction =
    process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  };
}

export function getLoginCookieOptions() {
  return {
    ...getAuthCookieOptions(),
    maxAge: JWT_EXPIRATION_SECONDS * 1000,
  };
}