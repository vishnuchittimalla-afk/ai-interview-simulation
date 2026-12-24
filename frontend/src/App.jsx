import { useState,useCallback,lazy,Suspense } from "react";

import "./App.css";
import "./pages/Auth.css";
import History from './pages/History';
import SetupInterview from "./pages/SetupInterview";
import Interview from "./pages/Interview";
import Results from "./pages/Results";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import useAuth from "./hooks/useAuth";


// ==========================================
// DEFAULT INTERVIEW SETTINGS
// ==========================================
const Analytics = lazy(() => import("./pages/Analytics"));

const DEFAULT_SETTINGS = {
  role: "Software Development Engineer",
  skills: [],
  difficulty: "Beginner",
  questionCount: 5,
  questions: [],
};


function App() {
  // ==========================================
  // INTERVIEW STATE
  // ==========================================

  const [currentPage, setCurrentPage] =
    useState("home");

  const [settings, setSettings] =
    useState(DEFAULT_SETTINGS);

  const [sessionResult, setSessionResult] =
    useState(null);

    const [resultsSource, setResultsSource] =
  useState("interview");


  // ==========================================
  // GLOBAL AUTHENTICATION STATE
  // ==========================================

  const {
    user,
    loading,
    authError,
    isAuthenticated,
    logout,
    refreshAuthentication,
  } = useAuth();


  // ==========================================
  // LOCAL AUTHENTICATION STATE
  // ==========================================

  const [loginMessage, setLoginMessage] =
    useState("");

  const [nextPageAfterLogin, setNextPageAfterLogin] =
    useState("home");

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState("");


  // ==========================================
  // INTERVIEW FUNCTIONS
  // ==========================================

  function startInterview(selectedSettings) {

    setSettings(selectedSettings);

    setSessionResult(null);

    setCurrentPage("interview");
  }


  function completeAssessment(completedSession) {

    setSessionResult(completedSession);

    setResultsSource("interview");

    setCurrentPage("results");
  }


  function restartInterview() {

    setSessionResult(null);

    setSettings(DEFAULT_SETTINGS);

    setCurrentPage("home");
  }


  // ==========================================
  // AUTHENTICATION NAVIGATION
  // ==========================================

  function openLogin(nextPage = "home") {

    setNextPageAfterLogin(nextPage);

    setLoginMessage("");

    setCurrentPage("login");
  }


  function openRegister() {

    setLoginMessage("");

    setCurrentPage("register");
  }


  function goHome() {

    setLoginMessage("");

    setNextPageAfterLogin("home");

    setCurrentPage("home");
  }


  function handleRegistrationSuccess() {

    setLoginMessage(
      "Account created successfully. Please log in."
    );

    setCurrentPage("login");
  }

  function openHistory() {

  if (!isAuthenticated) {

    openLogin("history");

    return;
  }

  setCurrentPage("history");
}


function openHistoricalResults(session) {

  setSessionResult(session);

  setResultsSource("history");

  setCurrentPage("results");
}


function handleResultsBack() {

  setSessionResult(null);

  if (resultsSource === "history") {

    setCurrentPage("history");

    return;
  }

  restartInterview();
}


function handleHistoryAuthenticationRequired() {

  setSessionResult(null);

  setSettings(DEFAULT_SETTINGS);

  openLogin("history");
}

const handleAnalyticsAuthenticationRequired =
  useCallback(() => {
    setSessionResult(null);
    setLoginMessage(
      "Your login session has expired. Please log in again."
    );
    setNextPageAfterLogin("analytics");
    setCurrentPage("login");
  }, []);


  function handleLoginSuccess() {

    setLoginMessage("");

    setLogoutError("");

    setCurrentPage(nextPageAfterLogin);

    setNextPageAfterLogin("home");
  }


  // ==========================================
  // START INTERVIEW
  // ==========================================

  function handleStartInterviewClick() {

    if (!isAuthenticated) {

      openLogin("setup");

      return;
    }

    setCurrentPage("setup");
  }

  function openAnalytics() {
  if (!isAuthenticated) {
    openLogin("analytics");
    return;
  }

  setCurrentPage("analytics");
}


  // ==========================================
  // LOGOUT
  // ==========================================

  async function handleLogout() {

    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    setLogoutError("");

    try {

      await logout();

      setSessionResult(null);

      setSettings(DEFAULT_SETTINGS);

      setLoginMessage("");

      setNextPageAfterLogin("home");

      setCurrentPage("home");

      setResultsSource("interview");

    } catch (error) {

      setLogoutError(
        error.message ||
        "Could not log out. Please try again."
      );

    } finally {

      setLoggingOut(false);
    }
  }


  // ==========================================
  // AUTHENTICATION INITIALIZATION
  // ==========================================

  if (loading) {

    return (

      <main
        className="auth-loading"
        role="status"
      >

        <div className="auth-loading-spinner" />

        <p>Initializing InterviewAI...</p>

      </main>

    );
  }


  // ==========================================
  // AUTHENTICATION CONNECTION ERROR
  // ==========================================

  if (authError) {

    return (

      <main className="auth-loading">

        <h2>
          Could not verify authentication
        </h2>

        <p role="alert">
          {authError}
        </p>

        <button
          className="auth-submit-button"
          onClick={refreshAuthentication}
        >
          Retry Connection
        </button>

      </main>

    );
  }


  // ==========================================
  // LOGIN PAGE
  // ==========================================

  if (currentPage === "login") {

    return (

      <Login
        onSuccess={handleLoginSuccess}
        onRegister={openRegister}
        onBack={goHome}
        successMessage={loginMessage}
      />

    );
  }


  // ==========================================
  // REGISTER PAGE
  // ==========================================

  if (currentPage === "register") {

    return (

      <Register
        onSuccess={handleRegistrationSuccess}
        onLogin={() => {
          setLoginMessage("");
          setCurrentPage("login");
        }}
        onBack={goHome}
      />

    );
  }


  // ==========================================
  // INTERVIEW SETUP PAGE
  // ==========================================

  if (currentPage === "setup") {

    return (

      <ProtectedRoute
        onLogin={() => openLogin("setup")}
      >

        <SetupInterview
          onStartInterview={startInterview}
        />

      </ProtectedRoute>

    );
  }


  // ==========================================
  // INTERVIEW PAGE
  // ==========================================

  if (currentPage === "interview") {

    return (

      <ProtectedRoute
        onLogin={() => openLogin("setup")}
      >

        <Interview
          settings={settings}
          onBack={() => setCurrentPage("setup")}
          onSubmit={completeAssessment}
        />

      </ProtectedRoute>

    );
  }


  // ==========================================
  // RESULTS PAGE
  // ==========================================

if (
  currentPage === "results" &&
  sessionResult
) {

  return (

    <ProtectedRoute
      onLogin={() => openLogin("home")}
    >

      <Results
        session={sessionResult}
        onRestart={handleResultsBack}
        restartLabel={
          resultsSource === "history"
            ? "Back to History"
            : "Start New Interview"
        }
      />

    </ProtectedRoute>

  );
}

  // ==========================================
// INTERVIEW HISTORY PAGE
// ==========================================

if (currentPage === "history") {

  return (

    <ProtectedRoute
      onLogin={() => openLogin("history")}
    >

      <History
        onBack={goHome}
        onViewResults={openHistoricalResults}
        onStartInterview={handleStartInterviewClick}
        onAuthenticationRequired={
          handleHistoryAuthenticationRequired
        }
      />

    </ProtectedRoute>

  );
}


// ==========================================
// ANALYTICS PAGE
// ==========================================

if (currentPage === "analytics") {
  return (
    <ProtectedRoute
      onLogin={() => openLogin("analytics")}
    >
      <Suspense
        fallback={
          <main className="auth-loading" role="status">
            <div className="auth-loading-spinner" />
            <p>Loading analytics dashboard...</p>
          </main>
        }
      >
        <Analytics
          onBack={goHome}
          onStartInterview={handleStartInterviewClick}
          onAuthenticationRequired={
            handleAnalyticsAuthenticationRequired
          }
        />
      </Suspense>
    </ProtectedRoute>
  );
}

  // ==========================================
  // HOME PAGE
  // ==========================================

  return (

    <div className="app">

      {/* NAVIGATION BAR */}

      <header className="navbar">

        <h1>InterviewAI</h1>

        <nav>

          <a href="#home">Home</a>

          <a href="#how-it-works">
            How It Works
          </a>

          <a href="#about">About</a>

        </nav>


        {/* AUTHENTICATION ACTIONS */}

        <div className="nav-auth-actions">

          {isAuthenticated ? (

            <>

    <button
      type="button"
      className="nav-history-button"
      onClick={openHistory}
      disabled={loggingOut}
    >
      History
    </button>

    <button
  className="nav-analytics-button"
  onClick={openAnalytics}
>
  Analytics
</button>

    <span className="nav-user-name">
      Hi, {user.name}
    </span>

    <button
      type="button"
      className="nav-logout-button"
      onClick={handleLogout}
      disabled={loggingOut}
    >

      {loggingOut
        ? "Logging out..."
        : "Log Out"}

    </button>

  </>

          ) : (

            <>

              <button
                type="button"
                className="nav-login-button"
                onClick={() => openLogin("home")}
              >

                Log In

              </button>


              <button
                type="button"
                className="nav-register-button"
                onClick={() => {
                  setNextPageAfterLogin("home");
                  openRegister();
                }}
              >

                Sign Up

              </button>

            </>

          )}

        </div>

      </header>


      {/* LOGOUT ERROR */}

      {logoutError && (

        <p
          className="nav-auth-error"
          role="alert"
        >

          {logoutError}

        </p>

      )}


      {/* HERO SECTION */}

      <main id="home">

      <section className="hero" aria-labelledby="hero-title">

        <div className="hero-content">

          <p className="tag">

            AI-POWERED MOCK INTERVIEWS

          </p>


          <h2 id="hero-title">

            Practice interviews.

            <br />

            Build confidence.

          </h2>


          <p className="description">

            Prepare for job interviews with personalized
            questions, AI-based response assessment,
            and clear suggestions for improvement.

          </p>


          <button
            type="button"
            className="start-button"
            onClick={handleStartInterviewClick}
            disabled={loggingOut}
          >

            Start Practice Interview

          </button>

        </div>


        {/* HERO CARD */}

        <div className="hero-card">

          <span className="card-icon">
            🤖
          </span>

          <h3>Your AI Interview Coach</h3>

          <p>

            Choose a role, answer questions, and receive
            feedback on clarity, relevance, correctness,
            and completeness.

          </p>

        </div>

      </section>

      <section id="how-it-works" className="home-section">
        <h2>How it works</h2>
        <div className="home-steps">
          <article>
            <h3>1. Set up your interview</h3>
            <p>Choose a job role, skills, difficulty, and question count.</p>
          </article>
          <article>
            <h3>2. Answer technical questions</h3>
            <p>Practice with AI-generated questions tailored to your selection.</p>
          </article>
          <article>
            <h3>3. Review your performance</h3>
            <p>Receive scores, actionable feedback, and track your interview progress.</p>
          </article>
        </div>
      </section>

      <section id="about" className="home-section">
        <h2>About InterviewAI</h2>
        <p>
          InterviewAI is a mock interview practice platform that evaluates
          answers using clarity, relevance, technical correctness, and
          completeness. AI feedback is intended for practice, not hiring decisions.
        </p>
      </section>

      </main>

    </div>

  );
}


export default App;