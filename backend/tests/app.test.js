import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import mongoose from "mongoose";
import User from "../models/User.js";
import InterviewAttempt from "../models/InterviewAttempt.js";
import InterviewSession from "../models/InterviewSession.js";

// Test credentials and data are deliberately synthetic.
// This process must never use Atlas or the real Gemini service.
const ORIGIN = "http://localhost:5173";
const SERVICE_KEY = "fixture-internal-key-only-for-testing-123";
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "0",
  FRONTEND_URL: ORIGIN,
  JWT_SECRET: "fixture-jwt-secret-only-for-testing-123",
  AI_SERVICE_KEY: SERVICE_KEY,
  AI_SERVICE_TIMEOUT_MS: "5000",
  MONGODB_URI: "mongodb://127.0.0.1:1/interviewai_test_never_connect",
});

const users = [];
const attempts = [];
const sessions = [];
const aiCalls = [];
let appServer;
let aiServer;
let baseUrl;

const sameId = (a, b) => String(a) === String(b);

async function validatedDocument(Model, values) {
  const instance = new Model(values);
  await instance.validate();
  const doc = instance.toObject();
  doc.createdAt = new Date();
  doc.updatedAt = new Date();
  return doc;
}

function sessionMatches(session, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "attempts.attemptId") {
      return session.attempts.some((attempt) =>
        value.$in.some((id) => sameId(attempt.attemptId, id))
      );
    }
    if (key === "skills") {
      return session.skills.includes(value);
    }
    return sameId(session[key], value);
  });
}

function populateSession(session) {
  if (!session) return null;

  return {
    ...session,
    attempts: session.attempts.map((attempt) => ({ ...attempt })),
    async populate({ match }) {
      this.attempts = this.attempts.map((attempt) => ({
        ...attempt,
        attemptId: attempts.find((stored) =>
          sameId(stored._id, attempt.attemptId) &&
          sameId(stored.userId, match.userId)
        ) ?? null,
      }));
      return this;
    },
  };
}

// Replace only the database boundary, not the route/controller logic.
function mockDatabase() {
  mock.method(mongoose, "connect", async () => {
    throw new Error("Database connections are forbidden in this test suite");
  });

  mock.method(User, "exists", async ({ email }) =>
    users.find((user) => user.email === email) ?? null
  );

  mock.method(User, "create", async (values) => {
    const user = await validatedDocument(User, values);
    users.push(user);
    return user;
  });

  mock.method(User, "findOne", ({ email }) => ({
    select: async () => users.find((user) => user.email === email) ?? null,
  }));

  mock.method(User, "findById", (id) => ({
    select: async () => users.find((user) => sameId(user._id, id)) ?? null,
  }));

  mock.method(InterviewAttempt, "create", async (values) => {
    const attempt = await validatedDocument(InterviewAttempt, values);
    attempts.push(attempt);
    return attempt;
  });

  mock.method(InterviewAttempt, "find", (filter) => ({
    lean: async () => {
      assert.ok(filter.userId, "Attempt lookup must be user-scoped");
      return attempts.filter((attempt) =>
        sameId(attempt.userId, filter.userId) &&
        filter._id.$in.some((id) => sameId(id, attempt._id))
      );
    },
  }));

  mock.method(InterviewSession, "findOne", (filter) => {
    assert.ok(filter.userId, "Session lookup must be user-scoped");
    const doc = populateSession(
      sessions.find((session) => sessionMatches(session, filter))
    );

    // Mongoose queries support both await and chained populate().
    return {
      then(resolve, reject) {
        return Promise.resolve(doc).then(resolve, reject);
      },
      populate: async (options) => doc ? doc.populate(options) : null,
    };
  });

  mock.method(InterviewSession, "create", async (values) => {
    const session = await validatedDocument(InterviewSession, values);
    sessions.push(session);
    return populateSession(session);
  });

  mock.method(InterviewSession, "find", (filter) => {
    assert.ok(filter.userId, "History lookup must be user-scoped");
    let results = sessions.filter((session) => sessionMatches(session, filter));
    const query = {
      select() { return query; },
      sort(order) {
        results.sort((a, b) => {
          for (const [field, direction] of Object.entries(order)) {
            const av = field === "_id" ? String(a[field]) : a[field];
            const bv = field === "_id" ? String(b[field]) : b[field];
            if (av < bv) return -direction;
            if (av > bv) return direction;
          }
          return 0;
        });
        return query;
      },
      skip(n) { results = results.slice(n); return query; },
      limit(n) { results = results.slice(0, n); return query; },
      lean: async () => results,
    };
    return query;
  });

  mock.method(InterviewSession, "countDocuments", async (filter) =>
    sessions.filter((session) => sessionMatches(session, filter)).length
  );

  // Tests the analytics endpoint's ownership and empty-result handling.
  // It does NOT execute MongoDB's aggregation pipeline.
  mock.method(InterviewSession, "aggregate", (pipeline) => ({
    option: async () => {
      assert.ok(pipeline[0].$match.userId);
      assert.equal(pipeline[0].$match.status, "completed");
      return [];
    },
  }));
}

function jsonResponse(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(data));
}

// A real local HTTP server emulates the FastAPI contract.
function fakeAiService() {
  return createServer(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const data = JSON.parse(Buffer.concat(chunks).toString());
      aiCalls.push({ path: request.url, data });

      if (request.headers["x-internal-api-key"] !== SERVICE_KEY) {
        return jsonResponse(response, 401, { detail: "Missing service key" });
      }

      if (request.url === "/generate-questions") {
        return jsonResponse(response, 200, {
          questions: Array.from({ length: data.question_count }, (_, i) => ({
            id: i + 1,
            skill: data.skills[i % data.skills.length],
            question: `Explain a core concept in ${data.skills[i % data.skills.length]} (question ${i + 1}).`,
          })),
        });
      }

      if (request.url === "/assess") {
        if (data.answer === "__fixture_provider_timeout__") {
          return jsonResponse(response, 504, { detail: "Simulated timeout" });
        }
        if (data.answer === "__fixture_provider_unavailable__") {
          return jsonResponse(response, 503, { detail: "Simulated downtime" });
        }
        if (data.answer === "__fixture_invalid_response__") {
          return jsonResponse(response, 200, { overall_score: 999 });
        }

        return jsonResponse(response, 200, {
          word_count: data.answer.split(/\s+/).length,
          overall_score: 87.5,
          scores: { clarity: 80, relevance: 90, correctness: 100, completeness: 70 },
          strengths: ["Clear explanation"],
          suggestions: ["Add an example", "Explain a trade-off"],
          feedback: "Mock assessment for automated tests.",
        });
      }

      return jsonResponse(response, 404, { detail: "Unknown endpoint" });
    } catch {
      return jsonResponse(response, 400, { detail: "Invalid fixture request" });
    }
  });
}

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections?.();
  });
}

before(async () => {
  mockDatabase();
  aiServer = fakeAiService();
  process.env.AI_SERVICE_URL = await listen(aiServer);

  // Import the Express app only after the test configuration is set.
  const { default: app } = await import("../app.js");
  appServer = createServer(app);
  baseUrl = await listen(appServer);
});

after(async () => {
  try {
    await close(appServer);
    await close(aiServer);
  } finally {
    mock.restoreAll();
  }
});

async function request(path, options = {}) {
  const { method = "GET", body, cookie, origin = ORIGIN, raw } = options;
  const headers = {};
  if (origin) headers.Origin = origin;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined || raw !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(baseUrl + path, {
    method,
    headers,
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    signal: AbortSignal.timeout(10000),
  });
  return {
    status: response.status,
    data: await response.json(),
    cookie: response.headers.get("set-cookie"),
    headers: response.headers,
  };
}

const post = (path, body, cookie) => request(path, { method: "POST", body, cookie });
const expectStatus = (result, status) =>
  assert.equal(result.status, status, JSON.stringify(result.data));

const firstUser = {
  name: "Regression Test A",
  email: "fixture-a@example.test",
  password: "LocalTestPassword@123",
};
const secondUser = { ...firstUser, name: "Regression Test B", email: "fixture-b@example.test" };
const configuration = {
  role: "Software Development Engineer",
  difficulty: "Intermediate",
  skills: ["Java", "DBMS"],
  question_count: 3,
};

// This workflow intentionally runs sequentially: later requests use
// authentication cookies and assessment IDs issued by earlier requests.
test("Express API regression workflow", async (t) => {
  let cookieA;
  let cookieB;
  let questions;
  let sessionId;
  let sessionPayload;

  await t.test("Health endpoint and security headers", async () => {
    const result = await request("/api/health");
    expectStatus(result, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal(result.headers.get("x-powered-by"), null);
    assert.ok(result.headers.get("x-content-type-options"));
  });

  await t.test("Reject untrusted origin", async () => {
    expectStatus(await request("/api/auth/register", {
      method: "POST", body: firstUser, origin: "https://untrusted.example",
    }), 403);
  });

  await t.test("Reject missing origin", async () => {
    expectStatus(await request("/api/auth/register", {
      method: "POST", body: firstUser, origin: null,
    }), 403);
  });

  await t.test("Reject malformed JSON", async () => {
    expectStatus(await request("/api/auth/register", {
      method: "POST", raw: "{not json}",
    }), 400);
  });

  await t.test("Reject short password", async () => {
    expectStatus(await post("/api/auth/register", {
      ...firstUser, password: "short",
    }), 400);
  });

  await t.test("Register two users and never expose their password hashes", async () => {
    for (const user of [firstUser, secondUser]) {
      const result = await post("/api/auth/register", user);
      expectStatus(result, 201);
      assert.ok(!("passwordHash" in result.data.user));
    }
    assert.equal(users.length, 2);
  });

  await t.test("Reject duplicate registration", async () => {
    expectStatus(await post("/api/auth/register", firstUser), 409);
  });

  await t.test("Reject wrong password", async () => {
    expectStatus(await post("/api/auth/login", { ...firstUser, password: "wrong" }), 401);
  });

  await t.test("Login and issue HTTP-only cookies", async () => {
    const a = await post("/api/auth/login", firstUser);
    const b = await post("/api/auth/login", secondUser);
    expectStatus(a, 200);
    expectStatus(b, 200);
    assert.match(a.cookie, /HttpOnly/i);
    assert.match(a.cookie, /SameSite=Lax/i);
    cookieA = a.cookie.split(";")[0];
    cookieB = b.cookie.split(";")[0];
  });

  await t.test("Authenticated user identity", async () => {
    const result = await request("/api/auth/me", { cookie: cookieA });
    expectStatus(result, 200);
    assert.equal(result.data.user.email, firstUser.email);
  });

  await t.test("Anonymous history access denied", async () => {
    expectStatus(await request("/api/sessions"), 401);
  });

  await t.test("Invalid JWT denied", async () => {
    expectStatus(await request("/api/auth/me", { cookie: "interviewai_token=invalid" }), 401);
  });

  await t.test("Reject unsupported question count before AI call", async () => {
    const count = aiCalls.length;
    const result = await post("/api/questions/generate", { ...configuration, question_count: 4 }, cookieA);
    expectStatus(result, 400);
    assert.equal(aiCalls.length, count);
  });

  await t.test("Generate three questions over HTTP with the internal service key", async () => {
    const result = await post("/api/questions/generate", configuration, cookieA);
    expectStatus(result, 200);
    questions = result.data.questions;
    assert.equal(questions.length, 3);
    assert.deepEqual(questions.map((q) => q.id), [1, 2, 3]);
  });

  const assessment = (answer, question = "What is Java?", difficulty = configuration.difficulty) => ({
    role: configuration.role, difficulty, question, answer,
  });

  await t.test("Reject invalid assessment difficulty before AI call", async () => {
    const count = aiCalls.length;
    expectStatus(await post("/api/assessments", assessment("Test answer", "What is Java?", "Expert"), cookieA), 400);
    assert.equal(aiCalls.length, count);
  });

  await t.test("Reject blank answer before AI call", async () => {
    const count = aiCalls.length;
    expectStatus(await post("/api/assessments", assessment(" "), cookieA), 400);
    assert.equal(aiCalls.length, count);
  });

  await t.test("Translate provider timeout to 504 without saving", async () => {
    const count = attempts.length;
    expectStatus(await post("/api/assessments", assessment("__fixture_provider_timeout__"), cookieA), 504);
    assert.equal(attempts.length, count);
  });

  await t.test("Translate provider unavailable to 503 without saving", async () => {
    const count = attempts.length;
    expectStatus(await post("/api/assessments", assessment("__fixture_provider_unavailable__"), cookieA), 503);
    assert.equal(attempts.length, count);
  });

  await t.test("Reject malformed AI response without saving", async () => {
    const count = attempts.length;
    expectStatus(await post("/api/assessments", assessment("__fixture_invalid_response__"), cookieA), 502);
    assert.equal(attempts.length, count);
  });

  await t.test("Assess all three answers with correct scores and service key", async () => {
    const references = [];
    for (const question of questions) {
      const result = await post("/api/assessments", assessment("A clear technical answer.", question.question), cookieA);
      expectStatus(result, 201);
      assert.equal(result.data.overallScore, 87.5);
      assert.equal(result.data.scores.correctness, 100);
      references.push({ attemptId: result.data.id, questionId: question.id, skill: question.skill });
    }
    assert.equal(attempts.length, 3);
    assert.ok(attempts.every((a) => sameId(a.userId, users[0]._id)));
    sessionPayload = {
      role: configuration.role,
      difficulty: configuration.difficulty,
      skills: configuration.skills,
      questionCount: 3,
      durationSeconds: 100,
      attempts: references,
    };
  });

  await t.test("Other user cannot create session using first user's attempts", async () => {
    expectStatus(await post("/api/sessions", sessionPayload, cookieB), 404);
  });

  await t.test("Create session and aggregate server-side scores", async () => {
    const result = await post("/api/sessions", sessionPayload, cookieA);
    expectStatus(result, 201);
    assert.equal(result.data.overallScore, 87.5);
    assert.equal(result.data.assessments.length, 3);
    sessionId = result.data.id;
  });

  await t.test("Repeated identical session request is idempotent", async () => {
    const result = await post("/api/sessions", sessionPayload, cookieA);
    expectStatus(result, 200);
    assert.equal(result.data.id, sessionId);
    assert.equal(sessions.length, 1);
  });

  await t.test("Changing a saved session request is a conflict", async () => {
    expectStatus(await post("/api/sessions", { ...sessionPayload, durationSeconds: 200 }, cookieA), 409);
  });

  await t.test("Owner can retrieve session", async () => {
    const result = await request("/api/sessions/" + sessionId, { cookie: cookieA });
    expectStatus(result, 200);
    assert.equal(result.data.id, sessionId);
  });

  await t.test("Other user cannot retrieve session", async () => {
    expectStatus(await request("/api/sessions/" + sessionId, { cookie: cookieB }), 404);
  });

  await t.test("History returns only authenticated user's sessions", async () => {
    const a = await request("/api/sessions", { cookie: cookieA });
    const b = await request("/api/sessions", { cookie: cookieB });
    expectStatus(a, 200);
    expectStatus(b, 200);
    assert.equal(a.data.sessions.length, 1);
    assert.equal(b.data.sessions.length, 0);
  });

  await t.test("Reject unsupported history limit", async () => {
    expectStatus(await request("/api/sessions?limit=51", { cookie: cookieA }), 400);
  });

  await t.test("Authenticated empty analytics result", async () => {
    const result = await request("/api/analytics", { cookie: cookieB });
    expectStatus(result, 200);
    assert.equal(result.data.summary.totalInterviews, 0);
  });

  await t.test("Enforce question generation limit per user", async () => {
    const results = [];
    for (let i = 0; i < 5; i++) {
      results.push(await post("/api/questions/generate", configuration, cookieA));
    }
    expectStatus(results.at(-1), 429);
    // A different user has a separate quota.
    expectStatus(await post("/api/questions/generate", configuration, cookieB), 200);
  });

  await t.test("Logout clears authentication cookie", async () => {
    const result = await post("/api/auth/logout", {}, cookieA);
    expectStatus(result, 200);
    assert.match(result.cookie, /Expires=Thu, 01 Jan 1970/i);
  });
});