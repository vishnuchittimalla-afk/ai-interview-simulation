import {
  useRef,
  useState,
} from "react";

import useAuth from "../hooks/useAuth";

import "./Auth.css";


function Register({
  onSuccess,
  onLogin,
  onBack,
}) {

  const { register } = useAuth();

  const [name, setName] = useState("");

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] = useState("");

  const submissionLock = useRef(false);


  // ========================================
  // REGISTER FORM SUBMISSION
  // ========================================

  async function handleSubmit(event) {

    event.preventDefault();

    if (submissionLock.current) {
      return;
    }

    setError("");


    // Validate name.

    if (
      name.trim().length < 2 ||
      name.trim().length > 80
    ) {

      setError(
        "Name must contain between 2 and 80 characters."
      );

      return;
    }


    // Validate password.

    if (password.length < 12) {

      setError(
        "Password must contain at least 12 characters."
      );

      return;
    }


    // bcrypt password byte limit.

    const passwordBytes =
      new TextEncoder().encode(password).length;

    if (passwordBytes > 72) {

      setError(
        "Password must not exceed 72 UTF-8 bytes."
      );

      return;
    }


    // Confirm password.

    if (password !== confirmPassword) {

      setError("Passwords do not match.");

      return;
    }


    submissionLock.current = true;

    setSubmitting(true);


    try {

      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      onSuccess();

    } catch (error) {

      setError(
        error.message ||
        "Could not create your account."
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

        <h1>Create your account</h1>

        <p className="auth-description">

          Start practising technical interviews
          and track your improvement.

        </p>


        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >

          <div className="auth-field">

            <label htmlFor="register-name">
              Full name
            </label>

            <input
              id="register-name"
              type="text"
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="Enter your name"
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
              disabled={submitting}
            />

          </div>


          <div className="auth-field">

            <label htmlFor="register-email">
              Email address
            </label>

            <input
              id="register-email"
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

            <label htmlFor="register-password">
              Password
            </label>

            <div className="auth-password-field">

              <input
                id="register-password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Create a password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required
                disabled={submitting}
                aria-describedby="password-help"
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() =>
                  setShowPassword(
                    (previous) => !previous
                  )
                }
                disabled={submitting}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >

                {showPassword ? "Hide" : "Show"}

              </button>

            </div>

            <small id="password-help">

              Use at least 12 characters.
              A memorable passphrase is a good option.

            </small>

          </div>


          <div className="auth-field">

            <label htmlFor="confirm-password">
              Confirm password
            </label>

            <input
              id="confirm-password"
              type={
                showPassword
                  ? "text"
                  : "password"
              }
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              placeholder="Re-enter your password"
              autoComplete="new-password"
              maxLength={72}
              required
              disabled={submitting}
            />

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
              !name.trim() ||
              !email.trim() ||
              !password ||
              !confirmPassword
            }
          >

            {submitting
              ? "Creating account..."
              : "Create Account →"}

          </button>

        </form>


        <p className="auth-switch">

          Already have an account?

          <button
            type="button"
            onClick={onLogin}
            disabled={submitting}
          >
            Log in
          </button>

        </p>

      </section>

    </main>
  );
}

export default Register;