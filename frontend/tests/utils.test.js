import { describe, expect, it } from "vitest";
import { buildSessionResult } from "../src/utils/sessionUtils";
import { getPerformanceLevel, formatScore, formatDuration } from "../src/utils/resultUtils";
import { getScoreColor } from "../src/utils/analyticsUtils";
import { settings, assessments } from "./fixtures";

describe("Session and score utilities", () => {
  it("calculates score and per-skill results", () => {
    const result = buildSessionResult(settings, assessments, 120);
    expect(result.overallScore).toBe(87.5);
    expect(result.answeredCount).toBe(3);
    expect(result.skillPerformance).toEqual([
      { skill: "Java", questionCount: 2, averageScore: 87.5 },
      { skill: "DBMS", questionCount: 1, averageScore: 87.5 },
    ]);
  });

  it("rejects an unfinished interview", () => {
    expect(() => buildSessionResult(settings, assessments.slice(0, 2), 60)).toThrow("unfinished interview");
  });

  it("marks an unassessed skill without inventing a score", () => {
    const result = buildSessionResult({ ...settings, skills: ["Java", "DBMS", "OS"] }, assessments, 120);
    expect(result.skillPerformance.at(-1)).toEqual({ skill: "OS", questionCount: 0, averageScore: null });
  });

  it.each([
    [85, "Excellent"], [70, "Good"], [50, "Average"], [30, "Needs Improvement"], [29, "Poor"],
  ])("classifies a score of %i", (score, label) => {
    expect(getPerformanceLevel(score).label).toBe(label);
  });

  it("formats valid and missing metric scores", () => {
    expect(formatScore(87.567)).toBe("87.57");
    expect(formatScore(NaN)).toBe("N/A");
  });

  it("formats durations at seconds, minutes and hours", () => {
    expect(formatDuration(15)).toBe("15s");
    expect(formatDuration(125)).toBe("2m 5s");
    expect(formatDuration(3660)).toBe("1h 1m 0s");
    expect(formatDuration(-1)).toBe("N/A");
  });

  it("uses a neutral color for unavailable analytics scores", () => {
    expect(getScoreColor(null)).toBe("#94a3b8");
  });
});
