import { useEffect, useRef, useState } from "react";

import {
    getInterviewHistory,
    getSessionById,
} from "../services/interviewApi";

import {
    JOB_ROLES,
    SKILL_CATEGORIES,
    DIFFICULTY_LEVELS,
} from "../constants/interviewOptions";

import {
    formatScore,
    formatDuration,
    formatDate,
} from "../utils/resultUtils";

import "./History.css";


// ==========================================
// DEFAULT FILTERS
// ==========================================

const DEFAULT_FILTERS = {
    role: "",
    difficulty: "",
    skill: "",
    sort: "newest",
};

const PAGE_SIZE = 10;


// ==========================================
// SCORE COLOR
// ==========================================

function getScoreClass(score) {
    if (score >= 85) return "excellent";
    if (score >= 70) return "good";
    if (score >= 50) return "average";

    return "poor";
}


// ==========================================
// HISTORY COMPONENT
// ==========================================

function History({
    onBack,
    onViewResults,
    onStartInterview,
    onAuthenticationRequired,
}) {

    const [sessions, setSessions] = useState([]);

    const [filters, setFilters] =
        useState(DEFAULT_FILTERS);

    const [page, setPage] = useState(1);

    const [pagination, setPagination] =
        useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [retryCount, setRetryCount] =
        useState(0);

    const [openingSessionId, setOpeningSessionId] =
        useState(null);

    const [sessionError, setSessionError] =
        useState("");

    const [authenticationExpired,
        setAuthenticationExpired] = useState(false);

    const sessionLock = useRef(false);


    // ========================================
    // RETRIEVE INTERVIEW HISTORY
    // ========================================

    useEffect(() => {

        const controller = new AbortController();

        let active = true;

        async function loadHistory() {

            setLoading(true);

            setError("");

            setSessionError("");

            setAuthenticationExpired(false);

            try {

                const data = await getInterviewHistory(
                    {
                        page,
                        limit: PAGE_SIZE,
                        ...filters,
                    },
                    controller.signal
                );

                if (!active) return;

                setSessions(data.sessions);

                setPagination(data.pagination);

            } catch (error) {

                if (!active || controller.signal.aborted) {
                    return;
                }

                setSessions([]);

                setPagination(null);

                setError(
                    error.message ||
                    "Could not retrieve interview history."
                );

                if (error.status === 401) {
                    setAuthenticationExpired(true);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        loadHistory();

        return () => {

            active = false;

            controller.abort();
        };

    }, [page, filters, retryCount]);


    // ========================================
    // UPDATE FILTERS
    // ========================================

    function handleFilterChange(name, value) {

        setFilters((previous) => ({
            ...previous,
            [name]: value,
        }));

        setPage(1);
    }


    // ========================================
    // RESET FILTERS
    // ========================================

    function resetFilters() {

        setFilters({ ...DEFAULT_FILTERS });

        setPage(1);
    }


    // ========================================
    // PAGINATION
    // ========================================

    function goToPreviousPage() {

        if (pagination?.hasPreviousPage) {

            setPage((previous) => previous - 1);
        }
    }


    function goToNextPage() {

        if (pagination?.hasNextPage) {

            setPage((previous) => previous + 1);
        }
    }


    // ========================================
    // RETRY HISTORY REQUEST
    // ========================================

    function retryHistory() {

        setRetryCount((previous) => previous + 1);
    }


    // ========================================
    // OPEN HISTORICAL INTERVIEW RESULTS
    // ========================================

    async function handleViewResults(sessionId) {

        if (sessionLock.current) return;

        sessionLock.current = true;

        setOpeningSessionId(sessionId);

        setSessionError("");

        let session;

        try {

            session = await getSessionById(sessionId);

        } catch (error) {

            setSessionError(
                error.message ||
                "Could not retrieve interview results."
            );

            if (error.status === 401) {
                setAuthenticationExpired(true);
            }

            return;

        } finally {

            sessionLock.current = false;

            setOpeningSessionId(null);
        }

        onViewResults(session);
    }


    const hasActiveFilters =
        Boolean(
            filters.role ||
            filters.difficulty ||
            filters.skill ||
            filters.sort !== "newest"
        );

    const openingSession =
        openingSessionId !== null;


    // ========================================
    // PAGE UI
    // ========================================

    return (

        <main className="history-page">

            <header className="history-navbar">

                <h2>InterviewAI</h2>

                <button
                    type="button"
                    className="history-secondary-button"
                    onClick={onBack}
                    disabled={openingSession}
                >
                    ← Back to Home
                </button>

            </header>


            <div className="history-container">

                {/* PAGE HEADING */}

                <section className="history-heading">

                    <div>

                        <p className="history-eyebrow">
                            YOUR INTERVIEW JOURNEY
                        </p>

                        <h1>Interview History</h1>

                        <p>
                            Review your previous interviews,
                            feedback and assessment results.
                        </p>

                    </div>

                    <button
                        type="button"
                        className="history-primary-button"
                        onClick={onStartInterview}
                        disabled={openingSession}
                    >
                        + New Interview
                    </button>

                </section>


                {/* TOTAL INTERVIEWS */}

                <section className="history-summary">

                    <p>
                        {hasActiveFilters
                            ? "Matching interviews"
                            : "Total completed interviews"}
                    </p>

                    <strong>
                        {loading
                            ? "..."
                            : pagination?.totalSessions ?? "—"}
                    </strong>

                </section>


                {/* FILTERS */}

                <section className="history-filters">

                    <div className="history-filter-heading">

                        <h3>Filter interviews</h3>

                        {hasActiveFilters && (

                            <button
                                type="button"
                                className="history-reset-button"
                                onClick={resetFilters}
                                disabled={openingSession}
                            >
                                Reset filters
                            </button>

                        )}

                    </div>


                    <div className="history-filter-grid">

                        {/* ROLE FILTER */}

                        <div className="history-filter-field">

                            <label htmlFor="history-role">
                                Job role
                            </label>

                            <select
                                id="history-role"
                                value={filters.role}
                                onChange={(event) =>
                                    handleFilterChange(
                                        "role",
                                        event.target.value
                                    )
                                }
                                disabled={openingSession}
                            >

                                <option value="">
                                    All roles
                                </option>

                                {JOB_ROLES.map((role) => (

                                    <option
                                        key={role}
                                        value={role}
                                    >
                                        {role}
                                    </option>

                                ))}

                            </select>

                        </div>


                        {/* DIFFICULTY FILTER */}

                        <div className="history-filter-field">

                            <label htmlFor="history-difficulty">
                                Difficulty
                            </label>

                            <select
                                id="history-difficulty"
                                value={filters.difficulty}
                                onChange={(event) =>
                                    handleFilterChange(
                                        "difficulty",
                                        event.target.value
                                    )
                                }
                                disabled={openingSession}
                            >

                                <option value="">
                                    All difficulties
                                </option>

                                {DIFFICULTY_LEVELS.map((level) => (

                                    <option
                                        key={level.name}
                                        value={level.name}
                                    >
                                        {level.name}
                                    </option>

                                ))}

                            </select>

                        </div>


                        {/* SKILL FILTER */}

                        <div className="history-filter-field">

                            <label htmlFor="history-skill">
                                Skill
                            </label>

                            <select
                                id="history-skill"
                                value={filters.skill}
                                onChange={(event) =>
                                    handleFilterChange(
                                        "skill",
                                        event.target.value
                                    )
                                }
                                disabled={openingSession}
                            >

                                <option value="">
                                    All skills
                                </option>

                                {SKILL_CATEGORIES.map((group) => (
                                    <optgroup
                                        key={group.name}
                                        label={group.name}
                                    >
                                        {group.skills.map((skill) => (
                                            <option
                                                key={skill}
                                                value={skill}
                                            >
                                                {skill}
                                            </option>
                                        ))}
                                    </optgroup>
                                ))}

                            </select>

                        </div>


                        {/* SORTING */}

                        <div className="history-filter-field">

                            <label htmlFor="history-sort">
                                Sort by
                            </label>

                            <select
                                id="history-sort"
                                value={filters.sort}
                                onChange={(event) =>
                                    handleFilterChange(
                                        "sort",
                                        event.target.value
                                    )
                                }
                                disabled={openingSession}
                            >

                                <option value="newest">
                                    Newest first
                                </option>

                                <option value="oldest">
                                    Oldest first
                                </option>

                                <option value="highest">
                                    Highest score
                                </option>

                                <option value="lowest">
                                    Lowest score
                                </option>

                            </select>

                        </div>

                    </div>

                </section>


                {/* SESSION RETRIEVAL ERROR */}

                {sessionError && (

                    <div
                        className="history-error"
                        role="alert"
                    >
                        {sessionError}
                    </div>

                )}


                {/* EXPIRED AUTHENTICATION */}

                {authenticationExpired && (

                    <div className="history-state">

                        <h3>Login required</h3>

                        <p>
                            Your login session is no longer valid.
                            Please log in again.
                        </p>

                        <button
                            type="button"
                            className="history-primary-button"
                            onClick={onAuthenticationRequired}
                        >
                            Log In
                        </button>

                    </div>

                )}


                {/* LOADING STATE */}

                {!authenticationExpired && loading && (

                    <div
                        className="history-state"
                        role="status"
                    >

                        <div className="history-spinner" />

                        <p>Loading interview history...</p>

                    </div>

                )}


                {/* ERROR STATE */}

                {!authenticationExpired &&
                    !loading && error && (

                        <div
                            className="history-state"
                            role="alert"
                        >

                            <h3>Could not load interviews</h3>

                            <p>{error}</p>

                            <button
                                type="button"
                                className="history-primary-button"
                                onClick={retryHistory}
                            >
                                Try Again
                            </button>

                        </div>

                    )}


                {/* EMPTY STATE */}

                {!authenticationExpired &&
                    !loading &&
                    !error &&
                    sessions.length === 0 && (

                        <div className="history-state">

                            <span className="history-empty-icon">
                                📋
                            </span>

                            <h3>
                                {page > 1
                                    ? "No interviews on this page"
                                    : hasActiveFilters
                                        ? "No matching interviews"
                                        : "No interviews yet"}
                            </h3>

                            <p>
                                {page > 1
                                    ? "Return to the previous page."
                                    : hasActiveFilters
                                        ? "Try changing or resetting your filters."
                                        : "Complete your first interview to start tracking your progress."}
                            </p>

                            <button
                                type="button"
                                className="history-primary-button"
                                onClick={
                                    page > 1
                                        ? goToPreviousPage
                                        : hasActiveFilters
                                            ? resetFilters
                                            : onStartInterview
                                }
                            >
                                {page > 1
                                    ? "Previous Page"
                                    : hasActiveFilters
                                        ? "Reset Filters"
                                        : "Start Interview"}
                            </button>

                        </div>

                    )}


                {/* INTERVIEW HISTORY CARDS */}

                {!authenticationExpired &&
                    !loading &&
                    !error &&
                    sessions.length > 0 && (

                        <section className="history-list">

                            {sessions.map((session) => (

                                <article
                                    key={session.id}
                                    className="history-card"
                                >

                                    <div className="history-card-top">

                                        <div>

                                            <h3>{session.role}</h3>

                                            <span
                                                className={
                                                    "history-difficulty " +
                                                    session.difficulty.toLowerCase()
                                                }
                                            >
                                                {session.difficulty}
                                            </span>

                                        </div>


                                        <div
                                            className={
                                                "history-score " +
                                                getScoreClass(
                                                    session.overallScore
                                                )
                                            }
                                        >

                                            <strong>
                                                {formatScore(
                                                    session.overallScore
                                                )}
                                            </strong>

                                            <small>/ 100</small>

                                        </div>

                                    </div>


                                    {/* SKILLS */}

                                    <div className="history-skills">

                                        {session.skills.map((skill) => (

                                            <span key={skill}>
                                                {skill}
                                            </span>

                                        ))}

                                    </div>


                                    {/* SESSION METADATA */}

                                    <div className="history-metadata">

                                        <span>
                                            📅 {formatDate(
                                                session.completedAt
                                            )}
                                        </span>

                                        <span>
                                            ⏱ {formatDuration(
                                                session.durationSeconds
                                            )}
                                        </span>

                                        <span>
                                            {session.answeredCount}/
                                            {session.questionCount} questions
                                        </span>

                                    </div>


                                    {/* VIEW RESULTS */}

                                    <div className="history-card-footer">

                                        <span className="history-completed">
                                            ✓ Completed
                                        </span>

                                        <button
                                            type="button"
                                            className="history-view-button"
                                            onClick={() =>
                                                handleViewResults(session.id)
                                            }
                                            disabled={openingSession}
                                        >

                                            {openingSessionId === session.id
                                                ? "Opening results..."
                                                : "View Results →"}

                                        </button>

                                    </div>

                                </article>

                            ))}

                        </section>

                    )}


                {/* PAGINATION */}

                {!authenticationExpired &&
                    !loading &&
                    !error &&
                    pagination &&
                    pagination.totalPages > 0 && (

                        <div className="history-pagination">

                            <button
                                type="button"
                                className="history-secondary-button"
                                onClick={goToPreviousPage}
                                disabled={
                                    !pagination.hasPreviousPage ||
                                    openingSession
                                }
                            >
                                ← Previous
                            </button>

                            <span>

                                Page {pagination.currentPage} of{" "}
                                {pagination.totalPages}

                            </span>

                            <button
                                type="button"
                                className="history-secondary-button"
                                onClick={goToNextPage}
                                disabled={
                                    !pagination.hasNextPage ||
                                    openingSession
                                }
                            >
                                Next →
                            </button>

                        </div>

                    )}

            </div>

        </main>
    );
}

export default History;