import { useState } from "react";
import "./SetupInterview.css";

function SetupInterview({ onStartInterview }) {
    const [role, setRole] = useState("Frontend Developer");
    const [difficulty, setDifficulty] = useState("Beginner");

    return (
        <main className="setup-page">
            <section className="setup-container">
                <p className="setup-label">STEP 1 OF 2</p>

                <h2>Set up your mock interview</h2>
                <p className="setup-description">
                    Select the role and difficulty level for your practice session.
                </p>

                <div className="form-group">
                    <label htmlFor="role">Choose a job role</label>

                    <select
                        id="role"
                        value={role}
                        onChange={(event) => setRole(event.target.value)}
                    >
                        <option>Frontend Developer</option>
                        <option>Backend Developer</option>
                        <option>Data Analyst</option>
                        <option>Software Tester</option>
                    </select>
                </div>

                <div className="form-group">
                    <p className="field-label">Choose difficulty</p>

                    <div className="difficulty-options">
                        {["Beginner", "Intermediate", "Advanced"].map((level) => (
                            <button
                                key={level}
                                className={difficulty === level ? "difficulty active" : "difficulty"}
                                onClick={() => setDifficulty(level)}
                            >
                                {level}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="selection-summary">
                    <strong>Your selection</strong>
                    <p>
                        Role: {role} <br />
                        Difficulty: {difficulty}
                    </p>
                </div>

                <button
                    className="continue-button"
                    onClick={() => onStartInterview({ role, difficulty })}
                >
                    Continue to interview →
                </button>
            </section>
        </main>
    );
}

export default SetupInterview;