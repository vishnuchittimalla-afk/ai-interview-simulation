import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

export class ConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export const FRONTEND_DIST = fileURLToPath(
  new URL("../../frontend/dist/", import.meta.url)
);

export function getTrustProxyHops(env = process.env) {
  const value = env.TRUST_PROXY_HOPS ?? "0";
  if (!/^[0-5]$/.test(value)) {
    throw new ConfigurationError("TRUST_PROXY_HOPS must be an integer from 0 to 5.");
  }
  return Number(value);
}

export function shouldServeFrontend(env = process.env) {
  return env.NODE_ENV === "production" || env.SERVE_FRONTEND === "true";
}

function requireSecret(env, name) {
  if (typeof env[name] !== "string" || Buffer.byteLength(env[name].trim(), "utf8") < 32) {
    throw new ConfigurationError(`${name} must contain at least 32 bytes.`);
  }
}

function parseHttpUrl(value, name) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigurationError(`${name} must be a valid HTTP(S) URL.`);
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new ConfigurationError(`${name} must be an HTTP(S) URL without credentials.`);
  }
  return url;
}

export function validateStartupConfig(env = process.env, dist = FRONTEND_DIST) {
  requireSecret(env, "JWT_SECRET");
  requireSecret(env, "AI_SERVICE_KEY");
  if (env.JWT_SECRET === env.AI_SERVICE_KEY) {
    throw new ConfigurationError("Use different JWT_SECRET and AI_SERVICE_KEY values.");
  }

  if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI ?? "")) {
    throw new ConfigurationError("MONGODB_URI must be configured.");
  }

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError("PORT must be an integer from 1 to 65535.");
  }

  const timeout = Number(env.AI_SERVICE_TIMEOUT_MS ?? 120000);
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 120000) {
    throw new ConfigurationError("AI_SERVICE_TIMEOUT_MS must be between 1000 and 120000.");
  }

  const production = env.NODE_ENV === "production";
  const origin = parseHttpUrl(
    env.FRONTEND_URL || (production || shouldServeFrontend(env) ? "" : "http://localhost:5173"),
    "FRONTEND_URL"
  );
  if (origin.origin !== (env.FRONTEND_URL || origin.origin)) {
    throw new ConfigurationError("FRONTEND_URL must be an exact origin with no trailing slash or path.");
  }
  if (production && origin.protocol !== "https:") {
    throw new ConfigurationError("FRONTEND_URL must use HTTPS in production.");
  }

  const aiUrl = parseHttpUrl(
    env.AI_SERVICE_URL || (production ? "" : "http://127.0.0.1:8000"),
    "AI_SERVICE_URL"
  );
  if (aiUrl.search || aiUrl.hash || aiUrl.pathname !== "/") {
    throw new ConfigurationError("AI_SERVICE_URL must be a service origin.");
  }

  if (shouldServeFrontend(env) && !existsSync(join(dist, "index.html"))) {
    throw new ConfigurationError("Frontend build missing. Build frontend/dist before starting.");
  }

  getTrustProxyHops(env);
  return { port };
}
