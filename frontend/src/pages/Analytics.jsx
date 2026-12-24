import {
  useEffect,
  useState,
} from "react";

import {
  getPerformanceAnalytics,
} from "../services/interviewApi";

import SummaryCards from
  "../components/analytics/SummaryCards";

import {
  PerformanceTrend,
  SkillPerformance,
  AssessmentMetrics,
  DifficultyPerformance,
  RolePerformance,
} from "../components/analytics/AnalyticsCharts";

import PerformanceInsights from
  "../components/analytics/PerformanceInsights";

import "./Analytics.css";

export default function Analytics({
  onBack,
  onStartInterview,
  onAuthenticationRequired,
}) {
  const [analytics, setAnalytics] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  // ========================================
  // FETCH ANALYTICS
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    let active = true;

    async function loadAnalytics() {
      setLoading(true);
      setError("");

      try {
        const data =
          await getPerformanceAnalytics(
            controller.signal
          );

        if (!active) return;

        if (
          !data?.summary ||
          !data?.averageScores ||
          !Array.isArray(data.performanceTrend) ||
          !Array.isArray(data.skillPerformance) ||
          !Array.isArray(data.difficultyPerformance) ||
          !Array.isArray(data.rolePerformance)
        ) {
          throw new Error(
            "Invalid analytics response received."
          );
        }

        setAnalytics(data);

      } catch (error) {
        if (
          !active ||
          controller.signal.aborted
        ) {
          return;
        }

        if (error.status === 401) {
          onAuthenticationRequired?.();
          return;
        }

        setError(
          error.message ||
          "Could not load performance analytics."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadAnalytics();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    refreshKey,
    onAuthenticationRequired,
  ]);

  // ========================================
  // REFRESH
  // ========================================

  function refreshAnalytics() {
    setRefreshKey(
      (previous) => previous + 1
    );
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="analytics-page">
      <header className="analytics-navbar">
        <button
          className="analytics-back-button"
          onClick={onBack}
        >
          ← Back to Home
        </button>

        <h1>InterviewAI</h1>
      </header>

      <main className="analytics-main">
        <div className="analytics-page-heading">
          <div>
            <p className="analytics-eyebrow">
              YOUR PREPARATION JOURNEY
            </p>

            <h1>Performance Analytics</h1>

            <p>
              Track your interview performance,
              identify strengths and improve your
              technical preparation.
            </p>
          </div>

          <button
            className="analytics-secondary-button"
            onClick={refreshAnalytics}
            disabled={loading}
          >
            {loading
              ? "Loading..."
              : "↻ Refresh"}
          </button>
        </div>

        {/* LOADING STATE */}

        {loading && (
          <section
            className="analytics-state"
            role="status"
          >
            <div className="analytics-spinner" />

            <h2>Loading your analytics</h2>

            <p>
              Calculating performance statistics...
            </p>
          </section>
        )}

        {/* ERROR STATE */}

        {!loading && error && (
          <section
            className="analytics-state"
            role="alert"
          >
            <span className="analytics-state-icon">
              ⚠️
            </span>

            <h2>Unable to load analytics</h2>

            <p>{error}</p>

            <button
              className="analytics-primary-button"
              onClick={refreshAnalytics}
            >
              Try Again
            </button>
          </section>
        )}

        {/* EMPTY STATE */}

        {!loading &&
          !error &&
          analytics?.summary.totalInterviews === 0 && (
            <section className="analytics-state">
              <span className="analytics-state-icon">
                📊
              </span>

              <h2>Your journey starts here</h2>

              <p>
                Complete your first practice
                interview to unlock performance
                analytics and personalized insights.
              </p>

              <button
                className="analytics-primary-button"
                onClick={onStartInterview}
              >
                Start Practice Interview
              </button>
            </section>
          )}

        {/* ANALYTICS DASHBOARD */}

        {!loading &&
          !error &&
          analytics?.summary.totalInterviews > 0 && (
            <>
              <SummaryCards
                summary={analytics.summary}
                skillCount={
                  analytics.skillPerformance.length
                }
              />

              <PerformanceTrend
                interviews={
                  analytics.performanceTrend
                }
              />

              <div className="analytics-two-column">
                <SkillPerformance
                  skills={
                    analytics.skillPerformance
                  }
                />

                <AssessmentMetrics
                  averageScores={
                    analytics.averageScores
                  }
                />
              </div>

              <DifficultyPerformance
                difficulties={
                  analytics.difficultyPerformance
                }
              />

              <RolePerformance
                roles={
                  analytics.rolePerformance
                }
              />

              <PerformanceInsights
                insights={analytics.insights}
              />

              <section className="analytics-action">
                <h2>Keep improving your skills</h2>

                <p>
                  Regular practice helps you identify
                  knowledge gaps and develop more
                  structured interview responses.
                </p>

                <button
                  className="analytics-primary-button"
                  onClick={onStartInterview}
                >
                  Start Another Interview
                </button>
              </section>
            </>
          )}
      </main>
    </div>
  );
}
