import { useRef, useState } from "react";

import "./SetupInterview.css";

import { generateQuestions } from "../services/interviewApi";

import {
  JOB_ROLES,
  SKILL_CATEGORIES,
  DIFFICULTY_LEVELS,
  QUESTION_COUNTS,
  MAX_SKILLS,
} from "../constants/interviewOptions";


function SetupInterview({ onStartInterview }) {

  // ==========================================
  // INTERVIEW CONFIGURATION STATE
  // ==========================================

  const [role, setRole] = useState(
    "Software Development Engineer"
  );

  const [skills, setSkills] = useState([]);

  const [difficulty, setDifficulty] = useState(
    "Beginner"
  );

  const [questionCount, setQuestionCount] = useState(5);

  // ==========================================
  // API STATE
  // ==========================================

  const [generating, setGenerating] = useState(false);

  const [error, setError] = useState("");

  const generationLock = useRef(false);

  // ==========================================
  // SELECT OR DESELECT SKILL
  // ==========================================

  function toggleSkill(skill) {

    setError("");

    setSkills((previousSkills) => {

      if (previousSkills.includes(skill)) {

        return previousSkills.filter(
          (item) => item !== skill
        );
      }

      if (previousSkills.length >= MAX_SKILLS) {
        return previousSkills;
      }

      return [...previousSkills, skill];
    });
  }

  // ==========================================
  // GENERATE INTERVIEW
  // ==========================================

  async function handleStartInterview(event) {

    event.preventDefault();

    if (generationLock.current) {
      return;
    }

    if (skills.length === 0) {

      setError(
        "Please select at least one technical skill."
      );

      return;
    }

    generationLock.current = true;

    setGenerating(true);
    setError("");

    const configuration = {
      role,
      skills: [...skills],
      difficulty,
      questionCount,
    };

    try {

      const questions = await generateQuestions(
        configuration
      );

      onStartInterview({
        ...configuration,
        questions,
      });

    } catch (error) {

      setError(
        error.message ||
        "Could not generate interview questions."
      );

    } finally {

      generationLock.current = false;

      setGenerating(false);
    }
  }

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <main className="setup-page">

      <section className="setup-container">

        <p className="setup-label">
          STEP 1 OF 2
        </p>

        <h2>Set up your mock interview</h2>

        <p className="setup-description">
          Choose your target role, technical skills,
          difficulty and interview length.
          AI will generate personalized questions for you.
        </p>

        <form onSubmit={handleStartInterview}>

          {/* JOB ROLE */}

          <div className="form-group">

            <label htmlFor="role">
              Choose a job role
            </label>

            <select
              id="role"
              value={role}
              disabled={generating}
              onChange={(event) =>
                setRole(event.target.value)
              }
            >

              {JOB_ROLES.map((jobRole) => (

                <option
                  key={jobRole}
                  value={jobRole}
                >
                  {jobRole}
                </option>

              ))}

            </select>

          </div>

          {/* TECHNICAL SKILLS */}

          <div className="form-group">

            <div className="skill-heading">

              <p className="field-label">
                Select technical skills
              </p>

              <span className="skill-counter">
                {skills.length} / {MAX_SKILLS} selected
              </span>

            </div>

            <p className="field-help">
              Select between one and five skills.
            </p>

            <div className="skill-categories">

              {SKILL_CATEGORIES.map((category) => (

                <div
                  className="skill-category"
                  key={category.name}
                >

                  <h4>{category.name}</h4>

                  <div className="skill-options">

                    {category.skills.map((skill) => {

                      const selected =
                        skills.includes(skill);

                      return (

                        <button
                          type="button"
                          key={skill}
                          aria-pressed={selected}
                          className={
                            selected
                              ? "skill-button selected"
                              : "skill-button"
                          }
                          disabled={
                            generating ||
                            (
                              !selected &&
                              skills.length >= MAX_SKILLS
                            )
                          }
                          onClick={() =>
                            toggleSkill(skill)
                          }
                        >

                          {selected && "✓ "}

                          {skill}

                        </button>

                      );
                    })}

                  </div>

                </div>

              ))}

            </div>

          </div>

          {/* DIFFICULTY */}

          <div className="form-group">

            <p className="field-label">
              Choose difficulty
            </p>

            <div className="difficulty-grid">

              {DIFFICULTY_LEVELS.map((level) => (

                <button
                  type="button"
                  key={level.name}
                  disabled={generating}
                  aria-pressed={
                    difficulty === level.name
                  }
                  className={
                    difficulty === level.name
                      ? "difficulty-card active"
                      : "difficulty-card"
                  }
                  onClick={() =>
                    setDifficulty(level.name)
                  }
                >

                  <strong>{level.name}</strong>

                  <span>
                    {level.description}
                  </span>

                </button>

              ))}

            </div>

          </div>

          {/* QUESTION COUNT */}

          <div className="form-group">

            <p className="field-label">
              Number of questions
            </p>

            <div className="question-count-options">

              {QUESTION_COUNTS.map((count) => (

                <button
                  type="button"
                  key={count}
                  disabled={generating}
                  aria-pressed={
                    questionCount === count
                  }
                  className={
                    questionCount === count
                      ? "count-button active"
                      : "count-button"
                  }
                  onClick={() =>
                    setQuestionCount(count)
                  }
                >

                  <strong>{count}</strong>

                  <span>Questions</span>

                </button>

              ))}

            </div>

          </div>

          {/* SELECTION SUMMARY */}

          <div className="selection-summary">

            <strong>Your interview configuration</strong>

            <p>
              Role: {role}
            </p>

            <p>
              Skills: {
                skills.length > 0
                  ? skills.join(", ")
                  : "None selected"
              }
            </p>

            <p>
              Difficulty: {difficulty}
            </p>

            <p>
              Questions: {questionCount}
            </p>

            <p>
              Estimated duration:
              {" "}
              {questionCount * 2}–{questionCount * 4} minutes
            </p>

          </div>

          {/* ERROR MESSAGE */}

          {error && (

            <div
              className="generation-error"
              role="alert"
            >
              {error}
            </div>

          )}

          {/* LOADING STATE */}

          {generating && (

            <div
              className="generation-loading"
              role="status"
              aria-live="polite"
            >

              <div className="generation-spinner" />

              <div>

                <strong>
                  Generating your personalized interview
                </strong>

                <p>
                  AI is preparing questions based on
                  your selected skills and difficulty.
                  Please wait.
                </p>

              </div>

            </div>

          )}

          {/* SUBMIT BUTTON */}

          <button
            type="submit"
            className="continue-button"
            disabled={
              generating ||
              skills.length === 0
            }
          >

            {generating
              ? "Generating questions..."
              : "Generate Interview →"}

          </button>

        </form>

      </section>

    </main>
  );
}

export default SetupInterview;