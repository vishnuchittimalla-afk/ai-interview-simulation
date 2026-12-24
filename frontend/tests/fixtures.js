export const user = {
  id: "fixture-user-id",
  name: "Test Candidate",
  email: "fixture@example.test",
};

export const settings = {
  role: "Software Development Engineer",
  skills: ["Java", "DBMS"],
  difficulty: "Intermediate",
  questionCount: 3,
  questions: [
    { id: 1, skill: "Java", question: "What is Java garbage collection?" },
    { id: 2, skill: "DBMS", question: "What is database normalization?" },
    { id: 3, skill: "Java", question: "What is an interface in Java?" },
  ],
};

export const scores = {
  clarity: 80, relevance: 90, correctness: 100, completeness: 70,
};

export const assessments = settings.questions.map((q) => ({
  id: "attempt-" + q.id,
  questionId: q.id,
  skill: q.skill,
  question: q.question,
  answer: "A clear technical answer.",
  wordCount: 4,
  overallScore: 87.5,
  scores: { ...scores },
  strengths: ["Clear explanation"],
  suggestions: ["Provide an example", "Discuss trade-offs"],
  feedback: "Good answer in the simulated assessment.",
}));

export const session = {
  id: "fixture-session-id",
  role: settings.role,
  difficulty: settings.difficulty,
  skills: settings.skills,
  questionCount: 3,
  answeredCount: 3,
  status: "completed",
  overallScore: 87.5,
  averageScores: { ...scores },
  skillPerformance: [
    { skill: "Java", questionCount: 2, averageScore: 87.5 },
    { skill: "DBMS", questionCount: 1, averageScore: 87.5 },
  ],
  durationSeconds: 120,
  sessionVersion: "1.0.0",
  completedAt: "2026-01-01T12:00:00Z",
  assessments,
};

export const emptyAnalytics = {
  summary: { totalInterviews: 0 },
  averageScores: {
    clarity: null, relevance: null, correctness: null, completeness: null,
  },
  performanceTrend: [],
  skillPerformance: [],
  difficultyPerformance: [],
  rolePerformance: [],
  insights: {},
};

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function historyResponse(sessions = []) {
  return {
    sessions,
    pagination: {
      currentPage: 1,
      totalPages: sessions.length ? 1 : 0,
      totalSessions: sessions.length,
      hasPreviousPage: false,
      hasNextPage: false,
    },
  };
}

// Mock only the fetch boundary, so the real API service modules run.
export function mockBackend({ authenticated = true, history = [] } = {}) {
  const state = {
    authenticated,
    history,
    calls: [],
    loginError: null,
    generationError: null,
    assessmentError: null,
    saveError: null,
    healthError: null,
    analyticsError: null,
    assessmentCount: 0,
  };

  fetch.mockImplementation(async (input, options = {}) => {
    const url = new URL(String(input));
    const method = options.method ?? "GET";
    const body = options.body ? JSON.parse(options.body) : undefined;
    state.calls.push({ path: url.pathname, query: url.searchParams, method, body, options });

    if (url.pathname === "/api/auth/me") {
      if (state.healthError) return jsonResponse({ message: state.healthError }, 503);
      return state.authenticated ? jsonResponse({ user }) : jsonResponse({ message: "Unauthorized" }, 401);
    }

    if (url.pathname === "/api/auth/register") {
      return jsonResponse({ user }, 201);
    }

    if (url.pathname === "/api/auth/login") {
      if (state.loginError) return jsonResponse({ message: state.loginError }, 401);
      state.authenticated = true;
      return jsonResponse({ user });
    }

    if (url.pathname === "/api/auth/logout") {
      state.authenticated = false;
      return jsonResponse({ message: "Logged out" });
    }

    if (url.pathname === "/api/questions/generate") {
      if (state.generationError) return jsonResponse({ message: state.generationError }, 503);
      const questions = settings.questions.map((q, i) => ({
        ...q, skill: body.skills[i % body.skills.length],
      }));
      return jsonResponse({ questions });
    }

    if (url.pathname === "/api/assessments") {
      if (state.assessmentError) return jsonResponse({ message: state.assessmentError }, 502);
      const fixture = assessments[state.assessmentCount++ % assessments.length];
      return jsonResponse({ ...fixture, question: body.question, answer: body.answer }, 201);
    }

    if (url.pathname === "/api/sessions" && method === "POST") {
      if (state.saveError) return jsonResponse({ message: state.saveError }, 503);
      return jsonResponse({ ...session, skills: body.skills }, 201);
    }

    if (url.pathname === "/api/sessions" && method === "GET") {
      return jsonResponse(historyResponse(state.history));
    }

    if (url.pathname === "/api/sessions/" + session.id) {
      return jsonResponse(session);
    }

    if (url.pathname === "/api/analytics") {
      if (state.analyticsError) return jsonResponse({ message: state.analyticsError }, 503);
      return jsonResponse(emptyAnalytics);
    }

    throw new Error("Unexpected mocked endpoint: " + url.pathname);
  });

  return state;
}
