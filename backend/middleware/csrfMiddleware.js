
const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

export function csrfProtection(
  request,
  response,
  next
) {
  if (SAFE_METHODS.has(request.method)) {
    return next();
  }

  const trustedOrigin = new URL(
    process.env.FRONTEND_URL ||
    "http://localhost:5173"
  ).origin;

  const requestOrigin = request.get("Origin");

  if (!requestOrigin) {
    return response.status(403).json({
      message: "Request origin is required.",
    });
  }

  if (requestOrigin !== trustedOrigin) {
    return response.status(403).json({
      message: "Request origin is not allowed.",
    });
  }

  return next();
}
