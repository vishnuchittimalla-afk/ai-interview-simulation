import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import mongoose from "mongoose";
import {
  getTrustProxyHops,
  shouldServeFrontend,
  validateStartupConfig,
} from "../config/deployment.js";
import { getAuthCookieOptions } from "../config/auth.js";

const fakeEnv = {
  NODE_ENV: "development",
  JWT_SECRET: "fixture-jwt-key-for-deployment-only-123456",
  AI_SERVICE_KEY: "fixture-ai-key-for-deployment-only-123456",
  MONGODB_URI: "mongodb://127.0.0.1:1/never_connect",
  FRONTEND_URL: "http://localhost:5173",
  AI_SERVICE_URL: "http://127.0.0.1:8000",
};

test("valid local config and default port", () => {
  assert.deepEqual(validateStartupConfig(fakeEnv), { port: 3000 });
});

for (const [description, overrides, pattern] of [
  ["missing JWT secret", { JWT_SECRET: "" }, /JWT_SECRET/],
  ["missing service key", { AI_SERVICE_KEY: "" }, /AI_SERVICE_KEY/],
  ["reused secrets", { AI_SERVICE_KEY: fakeEnv.JWT_SECRET }, /different/],
  ["missing MongoDB URI", { MONGODB_URI: "" }, /MONGODB_URI/],
  ["bad port", { PORT: "65536" }, /PORT/],
  ["bad timeout", { AI_SERVICE_TIMEOUT_MS: "120001" }, /TIMEOUT/],
  ["bad frontend URL", { FRONTEND_URL: "http:/localhost:5173" }, /FRONTEND_URL/],
  ["frontend URL contains path", { FRONTEND_URL: "https://example.invalid/app" }, /FRONTEND_URL/],
  ["AI URL contains credentials", { AI_SERVICE_URL: "https://user:pw@example.invalid" }, /AI_SERVICE_URL/],
  ["invalid proxy configuration", { TRUST_PROXY_HOPS: "true" }, /TRUST_PROXY_HOPS/],
  ["production requires HTTPS", { NODE_ENV: "production" }, /HTTPS/],
  ["production requires frontend URL", { NODE_ENV: "production", FRONTEND_URL: "" }, /FRONTEND_URL/],
  ["production requires AI URL", { NODE_ENV: "production", FRONTEND_URL: "https://example.invalid", AI_SERVICE_URL: "" }, /AI_SERVICE_URL/],
]) {
  test(description, () => {
    assert.throws(() => validateStartupConfig({ ...fakeEnv, ...overrides }), pattern);
  });
}

test("production must contain compiled frontend", () => {
  const dist = mkdtempSync(join(tmpdir(), "interviewai-dist-"));
  try {
    const env = {
      ...fakeEnv,
      NODE_ENV: "production",
      FRONTEND_URL: "https://interview.example.invalid",
    };
    assert.equal(shouldServeFrontend(env), true);
    assert.throws(() => validateStartupConfig(env, dist), /Frontend build missing/);
    writeFileSync(join(dist, "index.html"), "<html></html>");
    assert.deepEqual(validateStartupConfig(env, dist), { port: 3000 });
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test("proxy trust is off by default and explicit otherwise", () => {
  assert.equal(getTrustProxyHops({}), 0);
  assert.equal(getTrustProxyHops({ TRUST_PROXY_HOPS: "1" }), 1);
});

test("production cookies keep Secure, HttpOnly and SameSite=Lax", () => {
  const original = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    const options = getAuthCookieOptions();
    assert.equal(options.secure, true);
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, "lax");
  } finally {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  }
});

test("liveness, disconnected readiness and JSON 404", async () => {
  Object.assign(process.env, fakeEnv, { NODE_ENV: "test", SERVE_FRONTEND: "false", TRUST_PROXY_HOPS: "0" });
  const { default: app } = await import("../app.js");
  assert.equal(mongoose.connection.readyState, 0);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(baseUrl + "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("cache-control"), "no-store");
    const ready = await fetch(baseUrl + "/api/ready");
    assert.equal(ready.status, 503);
    assert.deepEqual(await ready.json(), { status: "not_ready", database: "disconnected" });
    const missing = await fetch(baseUrl + "/api/does-not-exist");
    assert.equal(missing.status, 404);
    assert.equal(await missing.json().then((data) => data.message), "API endpoint not found.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
