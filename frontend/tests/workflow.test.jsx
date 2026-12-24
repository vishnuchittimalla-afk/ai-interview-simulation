import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../src/App";
import AuthProvider from "../src/context/AuthProvider";
import SetupInterview from "../src/pages/SetupInterview";
import Interview from "../src/pages/Interview";
import { mockBackend, settings, session, user } from "./fixtures";

function renderApp() {
  return render(<AuthProvider><App /></AuthProvider>);
}

async function openSetup() {
  await screen.findByRole("heading", { name: "Set up your mock interview" });
}

async function chooseThreeQuestions(actor) {
  await actor.click(screen.getByRole("button", { name: "Java", exact: true }));
  await actor.click(screen.getByRole("button", { name: "DBMS", exact: true }));
  await actor.click(screen.getByRole("button", { name: /^Intermediate/ }));
  await actor.click(screen.getByRole("button", { name: /^3\s*Questions$/ }));
  await actor.click(screen.getByRole("button", { name: /Generate Interview/ }));
  await screen.findByText(settings.questions[0].question);
}

async function submitAllAnswers(actor) {
  for (let i = 0; i < settings.questions.length; i++) {
    await screen.findByText(settings.questions[i].question);
    await actor.type(screen.getByRole("textbox", { name: "Your interview answer" }), "A clear technical answer.");
    await actor.click(screen.getByRole("button", {
      name: i === 2 ? /Finish Interview/ : /Submit & Next Question/,
    }));
  }
}

describe("Authentication and interview workflow", () => {
  it("anonymous user is sent to login when starting an interview", async () => {
    mockBackend({ authenticated: false });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Start Practice Interview" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log In →" })).toBeDisabled();
  });

  it("successful login returns to the intended interview setup", async () => {
    const state = mockBackend({ authenticated: false });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Start Practice Interview" }));
    await actor.type(screen.getByLabelText("Email address"), user.email);
    await actor.type(screen.getByLabelText("Password", { exact: true }), "Fixture-password");
    await actor.click(screen.getByRole("button", { name: "Log In →" }));
    await openSetup();
    expect(state.authenticated).toBe(true);
  });

  it("displays an invalid-credentials error without opening setup", async () => {
    const state = mockBackend({ authenticated: false });
    state.loginError = "Invalid email or password";
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Start Practice Interview" }));
    await actor.type(screen.getByLabelText("Email address"), user.email);
    await actor.type(screen.getByLabelText("Password", { exact: true }), "Incorrect");
    await actor.click(screen.getByRole("button", { name: "Log In →" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("validates matching passwords before sending registration", async () => {
    const state = mockBackend({ authenticated: false });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Sign Up" }));
    await actor.type(screen.getByLabelText("Full name"), user.name);
    await actor.type(screen.getByLabelText("Email address"), user.email);
    await actor.type(screen.getByLabelText("Password", { exact: true }), "Fixture-password");
    await actor.type(screen.getByLabelText("Confirm password"), "Different-password");
    await actor.click(screen.getByRole("button", { name: "Create Account →" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match");
    expect(state.calls.some((call) => call.path === "/api/auth/register")).toBe(false);
  });

  it("registers a valid account and prompts the user to log in", async () => {
    const state = mockBackend({ authenticated: false });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Sign Up" }));
    await actor.type(screen.getByLabelText("Full name"), user.name);
    await actor.type(screen.getByLabelText("Email address"), user.email);
    await actor.type(screen.getByLabelText("Password", { exact: true }), "Fixture-password");
    await actor.type(screen.getByLabelText("Confirm password"), "Fixture-password");
    await actor.click(screen.getByRole("button", { name: "Create Account →" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Account created successfully");
    expect(state.calls.find((call) => call.path === "/api/auth/register").body).toEqual({
      name: user.name, email: user.email, password: "Fixture-password",
    });
  });

  it("restores authentication and logs out from the home page", async () => {
    const state = mockBackend();
    const actor = userEvent.setup();
    renderApp();
    expect(await screen.findByText("Hi, Test Candidate")).toBeInTheDocument();
    await actor.click(screen.getByRole("button", { name: "Log Out" }));
    expect(await screen.findByRole("button", { name: "Log In" })).toBeInTheDocument();
    expect(state.authenticated).toBe(false);
  });

  it("allows retrying an authentication connection error", async () => {
    const state = mockBackend();
    state.healthError = "Backend is unavailable";
    const actor = userEvent.setup();
    renderApp();
    expect(await screen.findByRole("alert")).toHaveTextContent("Backend is unavailable");
    state.healthError = null;
    await actor.click(screen.getByRole("button", { name: "Retry Connection" }));
    expect(await screen.findByText("Hi, Test Candidate")).toBeInTheDocument();
  });

  it("limits setup to five selectable skills and permits deselection", async () => {
    const actor = userEvent.setup();
    render(<SetupInterview onStartInterview={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Generate Interview/ })).toBeDisabled();
    for (const skill of ["Java", "Python", "JavaScript", "C", "C++"]) {
      await actor.click(screen.getByRole("button", { name: skill, exact: true }));
    }
    expect(screen.getByText("5 / 5 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "TypeScript", exact: true })).toBeDisabled();
    await actor.click(screen.getByRole("button", { name: /✓ Java$/ }));
    expect(screen.getByText("4 / 5 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "TypeScript", exact: true })).toBeEnabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports question generation failure and allows a retry", async () => {
    const state = mockBackend();
    state.generationError = "Question generation unavailable";
    const onStartInterview = vi.fn();
    const actor = userEvent.setup();
    render(<SetupInterview onStartInterview={onStartInterview} />);
    await actor.click(screen.getByRole("button", { name: "Java", exact: true }));
    await actor.click(screen.getByRole("button", { name: "DBMS", exact: true }));
    await actor.click(screen.getByRole("button", { name: /^3\s*Questions$/ }));
    await actor.click(screen.getByRole("button", { name: /Generate Interview/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Question generation unavailable");
    expect(onStartInterview).not.toHaveBeenCalled();
    state.generationError = null;
    await actor.click(screen.getByRole("button", { name: /Generate Interview/ }));
    await waitFor(() => expect(onStartInterview).toHaveBeenCalledTimes(1));
    expect(onStartInterview.mock.calls[0][0].questions).toHaveLength(3);
  });

  it("retains the answer when assessment fails, then allows retry", async () => {
    const state = mockBackend();
    state.assessmentError = "AI assessment unavailable";
    const actor = userEvent.setup();
    render(<Interview settings={settings} onBack={vi.fn()} onSubmit={vi.fn()} />);
    const input = screen.getByRole("textbox", { name: "Your interview answer" });
    expect(screen.getByRole("button", { name: /Submit & Next Question/ })).toBeDisabled();
    await actor.type(input, "Preserve this answer");
    await actor.click(screen.getByRole("button", { name: /Submit & Next Question/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("AI assessment unavailable");
    expect(input).toHaveValue("Preserve this answer");
    expect(screen.getByText(settings.questions[0].question)).toBeInTheDocument();
    state.assessmentError = null;
    await actor.click(screen.getByRole("button", { name: /Submit & Next Question/ }));
    expect(await screen.findByText(settings.questions[1].question)).toBeInTheDocument();
  });

  it("completes a full interview and displays the saved results", async () => {
    const state = mockBackend();
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Start Practice Interview" }));
    await openSetup();
    await chooseThreeQuestions(actor);
    await submitAllAnswers(actor);
    expect(await screen.findByRole("heading", { name: "Your Interview Results" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Overall interview score: 87.5 out of 100" })).toBeInTheDocument();
    expect(state.calls.filter((call) => call.path === "/api/assessments")).toHaveLength(3);
    const saves = state.calls.filter((call) => call.path === "/api/sessions" && call.method === "POST");
    expect(saves).toHaveLength(1);
    expect(saves[0].body.attempts.map((attempt) => attempt.questionId)).toEqual([1, 2, 3]);
    await actor.click(screen.getByRole("button", { name: /Expand All/ }));
    expect(screen.getAllByRole("heading", { name: "AI Assessment Feedback" })).toHaveLength(3);
    await actor.click(screen.getByRole("button", { name: "Collapse All" }));
    expect(screen.queryByRole("heading", { name: "AI Assessment Feedback" })).not.toBeInTheDocument();
  });

  it("retries saving with the identical payload without reassessing", async () => {
    const state = mockBackend();
    state.saveError = "Database unavailable";
    const onSubmit = vi.fn();
    const actor = userEvent.setup();
    render(<Interview settings={settings} onBack={vi.fn()} onSubmit={onSubmit} />);
    await submitAllAnswers(actor);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
    expect(onSubmit).not.toHaveBeenCalled();
    state.saveError = null;
    await actor.click(screen.getByRole("button", { name: "Retry Saving Session" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const saves = state.calls.filter((call) => call.path === "/api/sessions" && call.method === "POST");
    expect(saves).toHaveLength(2);
    expect(saves[1].body).toEqual(saves[0].body);
    expect(state.calls.filter((call) => call.path === "/api/assessments")).toHaveLength(3);
  });
});

describe("History and analytics", () => {
  it("shows empty history and refetches when a difficulty filter changes", async () => {
    const state = mockBackend();
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "History" }));
    expect(await screen.findByText("No interviews yet")).toBeInTheDocument();
    await actor.selectOptions(screen.getByLabelText("Difficulty"), "Advanced");
    expect(await screen.findByText("No matching interviews")).toBeInTheDocument();
    const visits = state.calls.filter((call) => call.path === "/api/sessions");
    expect(visits.at(-1).query.get("difficulty")).toBe("Advanced");
    expect(visits.at(-1).query.get("page")).toBe("1");
  });

  it("opens a historical report and returns to history", async () => {
    mockBackend({ history: [session] });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "History" }));
    await actor.click(await screen.findByRole("button", { name: /View Results/ }));
    expect(await screen.findByRole("heading", { name: "Your Interview Results" })).toBeInTheDocument();
    await actor.click(screen.getByRole("button", { name: "Back to History" }));
    expect(await screen.findByRole("heading", { name: "Interview History" })).toBeInTheDocument();
  });

  it("a new interview after viewing history returns to the new-interview flow", async () => {
    mockBackend({ history: [session] });
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "History" }));
    await actor.click(await screen.findByRole("button", { name: /View Results/ }));
    await actor.click(await screen.findByRole("button", { name: "Back to History" }));
    await actor.click(await screen.findByRole("button", { name: /Back to Home/i }));
    await actor.click(await screen.findByRole("button", { name: "Start Practice Interview" }));
    await openSetup();
    await chooseThreeQuestions(actor);
    await submitAllAnswers(actor);
    expect(await screen.findByRole("button", { name: "Start New Interview" })).toBeInTheDocument();
  });

  it("shows analytics empty state", async () => {
    mockBackend();
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Analytics" }));
    expect(await screen.findByRole("heading", { name: "Your journey starts here" })).toBeInTheDocument();
  });

  it("shows analytics errors and retries", async () => {
    const state = mockBackend();
    state.analyticsError = "Analytics temporarily unavailable";
    const actor = userEvent.setup();
    renderApp();
    await actor.click(await screen.findByRole("button", { name: "Analytics" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Analytics temporarily unavailable");
    state.analyticsError = null;
    await actor.click(screen.getByRole("button", { name: "Try Again" }));
    expect(await screen.findByRole("heading", { name: "Your journey starts here" })).toBeInTheDocument();
  });
});
