import useAuth from "../hooks/useAuth";
import "../pages/Auth.css";

function ProtectedRoute({
  children,
  onLogin,
}) {
  const {
    isAuthenticated,
    loading,
  } = useAuth();
  if (loading) {
    return (
      <main
        className="auth-loading"
        role="status"
      >
        <div className="auth-loading-spinner" />
        <p>Verifying your login session...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand">
            InterviewAI
          </div>
          <h1>Login required</h1>
          <p className="auth-description">
            Please log in to access your
            interview session.
          </p>
          <button
            className="auth-submit-button"
            onClick={onLogin}
          >
            Log In →
          </button>
        </section>
      </main>
    );
  }

  return children;
}

export default ProtectedRoute;
