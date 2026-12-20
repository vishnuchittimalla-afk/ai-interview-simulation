
import { useState } from "react";

import "./App.css";

import SetupInterview from "./pages/SetupInterview";
import Interview from "./pages/Interview";
import Results from "./pages/Results";
import "./pages/SetupInterview.css";


function App() {

  const [currentPage, setCurrentPage] = useState("home");

  const [settings, setSettings] = useState({
  role: "Software Development Engineer",
  skills: [],
  difficulty: "Beginner",
  questionCount: 5,
  questions: [],
});

const [sessionResult, setSessionResult] = useState(null);


// Start a new interview
function startInterview(selectedSettings) {

  setSettings(selectedSettings);

  setSessionResult(null);

  setCurrentPage("interview");
}


// Receive completed interview session
function completeAssessment(completedSession) {

  setSessionResult(completedSession);

  setCurrentPage("results");
}


// Restart application
function restartInterview() {

  setSessionResult(null);

  setCurrentPage("home");
}



if (currentPage === "results" && sessionResult) {

  return (

    <Results
      session={sessionResult}
      onRestart={restartInterview}
    />

  );
}


  // Setup page
  if (currentPage === "setup") {
    return (
      <SetupInterview
        onStartInterview={startInterview}
      />
    );
  }


  // Interview page
  if (currentPage === "interview") {
    return (
      <Interview
        settings={settings}
        onBack={() => setCurrentPage("setup")}
        onSubmit={completeAssessment}
      />
    );
  }


  // Home page
  return (
    <div className="app">

      <header className="navbar">
        <h1>InterviewAI</h1>

        <nav>
          <a href="#home">Home</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#about">About</a>
        </nav>
      </header>

      <main className="hero" id="home">

        <div className="hero-content">

          <p className="tag">
            AI-POWERED MOCK INTERVIEWS
          </p>

          <h2>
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
            className="start-button"
            onClick={() => setCurrentPage("setup")}
          >
            Start Practice Interview
          </button>

        </div>

        <div className="hero-card">

          <span className="card-icon">🤖</span>

          <h3>Your AI Interview Coach</h3>

          <p>
            Choose a role, answer questions, and receive
            feedback on clarity, relevance, correctness,
            and completeness.
          </p>

        </div>

      </main>

    </div>
  );
}

export default App;
