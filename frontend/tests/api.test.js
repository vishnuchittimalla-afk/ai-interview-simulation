import { describe, expect, it } from "vitest";
import {
  generateQuestions, getAssessment, createSession, getInterviewHistory,
  getSessionById, getPerformanceAnalytics,
} from "../src/services/interviewApi";
import { getCurrentUser, loginAccount } from "../src/services/authApi";
import { settings, session, jsonResponse, user } from "./fixtures";

describe("Frontend API contract", () => {
  it("sends question configuration using snake_case and cookies", async () => {
    fetch.mockResolvedValue(jsonResponse({ questions: settings.questions }));
    expect(await generateQuestions(settings)).toEqual(settings.questions);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain("/api/questions/generate");
    expect(options).toMatchObject({ method: "POST", credentials: "include" });
    expect(JSON.parse(options.body)).toEqual({
      role: settings.role, difficulty: settings.difficulty,
      skills: settings.skills, question_count: 3,
    });
  });

  it("rejects a malformed question generation result", async () => {
    fetch.mockResolvedValue(jsonResponse({ questions: [] }));
    await expect(generateQuestions(settings)).rejects.toThrow("invalid interview questions");
  });

  it("sends question and answer for assessment", async () => {
    fetch.mockResolvedValue(jsonResponse({ overallScore: 87.5 }, 201));
    await expect(getAssessment(settings, "What is Java?", "A language")).resolves.toEqual({ overallScore: 87.5 });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toContain("/api/assessments");
    expect(JSON.parse(options.body)).toEqual({
      role: settings.role, difficulty: settings.difficulty,
      question: "What is Java?", answer: "A language",
    });
    expect(options.credentials).toBe("include");
  });

  it("surfaces rate limit messages and retry time", async () => {
    fetch.mockResolvedValue(jsonResponse({ message: "Too many requests" }, 429, { "Retry-After": "25" }));
    await expect(generateQuestions(settings)).rejects.toMatchObject({
      status: 429, message: "Too many requests Retry in 25 seconds.",
    });
  });

  it("translates network failures", async () => {
    fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(getAssessment(settings, "Question", "Answer")).rejects.toThrow("Could not connect to the backend");
  });

  it("translates a request timeout", async () => {
    fetch.mockRejectedValue(new DOMException("Timed out", "TimeoutError"));
    await expect(generateQuestions(settings)).rejects.toThrow("Question generation timed out");
  });

  it("submits the exact session payload to Express", async () => {
    const payload = { role: settings.role, attempts: [] };
    fetch.mockResolvedValue(jsonResponse(session, 201));
    expect(await createSession(payload)).toEqual(session);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(payload);
  });

  it("includes history pagination and filters", async () => {
    fetch.mockResolvedValue(jsonResponse({ sessions: [] }));
    await getInterviewHistory({ page: 2, limit: 10, role: "Backend Developer", difficulty: "Advanced", skill: "C++", sort: "highest" });
    const url = new URL(fetch.mock.calls[0][0]);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2", limit: "10", role: "Backend Developer", difficulty: "Advanced", skill: "C++", sort: "highest",
    });
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
  });

  it("protects session retrieval with cookies", async () => {
    fetch.mockResolvedValue(jsonResponse(session));
    await getSessionById("fixture-session-id");
    expect(fetch.mock.calls[0][0]).toContain("/api/sessions/fixture-session-id");
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
  });

  it("reports expired history authentication", async () => {
    fetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));
    await expect(getInterviewHistory()).rejects.toMatchObject({ status: 401 });
  });

  it("requests analytics using cookies", async () => {
    fetch.mockResolvedValue(jsonResponse({ summary: { totalInterviews: 0 } }));
    await getPerformanceAnalytics();
    expect(fetch.mock.calls[0][0]).toContain("/api/analytics");
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
  });

  it("uses cookies for login and returns authenticated user", async () => {
    fetch.mockResolvedValue(jsonResponse({ user }));
    const credentials = { email: user.email, password: "Fixture-password" };
    expect(await loginAccount(credentials)).toEqual({ user });
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(credentials);
  });

  it("preserves unauthorized status for authentication restore", async () => {
    fetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));
    await expect(getCurrentUser()).rejects.toMatchObject({ status: 401 });
  });
});
