import { useState } from "react";
import "./App.css";
import SetupInterview from "./pages/SetupInterview";
import Interview from "./pages/Interview";
import Results from "./pages/Results";

function App() {
  const [currentPage, setCurrentPage] = useState("home");

  const [settings, setSettings] = useState({
    role: "Frontend Developer",
    difficulty: "Beginner",
  });

  const [answer,setAnswer] = useState("")

  function startInterview(selectedSettings) {
    setSettings(selectedSettings);
    setCurrentPage("interview");
  }

  function submitAnswer(userAnswer) {
  setAnswer(userAnswer);
  setCurrentPage("results");
}

if (currentPage === "results") {
  return (
    <Results
      settings={settings}
      answer={answer}
      onRestart={() => setCurrentPage("home")}
    />
  );
}

  if (currentPage === "setup") {
    return <SetupInterview onStartInterview={startInterview} />;
  }

  if (currentPage === "interview") {
    return (
      <Interview
        settings={settings}
        onBack={() => setCurrentPage("setup")}
        onSubmit = {submitAnswer}
      />
    );
  }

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
          <p className="tag">AI-POWERED MOCK INTERVIEWS</p>

          <h2>
            Practice interviews.
            <br />
            Build confidence.
          </h2>

          <p className="description">
            Prepare for job interviews with personalized questions, AI-based
            response assessment, and clear suggestions for improvement.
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
            Choose a role, answer questions, and receive feedback on clarity,
            relevance, correctness, and completeness.
          </p>
        </div>
      </main>
    </div>
  );
}

export default App;