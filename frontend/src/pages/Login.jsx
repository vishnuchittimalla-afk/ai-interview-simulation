import {
  useRef,
  useState,
} from "react";

import useAuth from "../hooks/useAuth";

import "./Auth.css";


function Login({
  onSuccess,
  onRegister,
  onBack,
  successMessage = "",
}) {

  const { login } = useAuth();

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] = useState("");

  const submissionLock = useRef(false);


  // ========================================
  // LOGIN FORM SUBMISSION
  // ========================================

  async function handleSubmit(event) {

    event.preventDefault();

    if (submissionLock.current) {
      return;
    }

    submissionLock.current = true;

    setSubmitting(true);

    setError("");

    try {

      await login({
        email: email.trim(),
        password,
      });

      onSuccess();

    } catch (error) {

      setError(
        error.message ||
        "Could not log in. Please try again."
      );

    } finally {

      submissionLock.current = false;

      setSubmitting(false);
    }
  }


  return (

    <main className="auth-page">

      <section className="auth-card">

        <button
          type="button"
          className="auth-back-button"
          onClick={onBack}
          disabled={submitting}
        >
          ← Back to home
        </button>


        <div className="auth-brand">
          InterviewAI
        </div>

        <h1>Welcome back</h1>

        <p className="auth-description">

          Log in to practise interviews and track
          your performance.

        </p>


        {successMessage && (

          <div
            className="auth-success"
            role="status"
          >
            {successMessage}
          </div>

        )}


        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >

          <div className="auth-field">

            <label htmlFor="login-email">
              Email address
            </label>

            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={254}
              required
              disabled={submitting}
            />

          </div>


          <div className="auth-field">

            <label htmlFor="login-password">
              Password
            </label>

            <div className="auth-password-field">

              <input
                id="login-password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter your password"
                autoComplete="current-password"
                maxLength={72}
                required
                disabled={submitting}
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() =>
                  setShowPassword(
                    (previous) => !previous
                  )
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                disabled={submitting}
              >

                {showPassword ? "Hide" : "Show"}

              </button>

            </div>

          </div>


          {error && (

            <div
              className="auth-error"
              role="alert"
            >
              {error}
            </div>

          )}


          <button
            type="submit"
            className="auth-submit-button"
            disabled={
              submitting ||
              !email.trim() ||
              !password
            }
          >

            {submitting
              ? "Logging in..."
              : "Log In →"}

          </button>

        </form>


        <p className="auth-switch">

          Don't have an account?

          <button
            type="button"
            onClick={onRegister}
            disabled={submitting}
          >
            Create an account
          </button>

        </p>

      </section>

    </main>
  );
}

export default Login;