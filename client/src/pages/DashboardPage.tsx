import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { getCurrentUser } from "../api/auth.api";
import { clearAuthSession, getAuthToken } from "../api/auth-session";
import { getMyAttempts, getQuizzes } from "../api/quiz.api";
import type { Quiz, QuizAttemptSummary } from "../features/quizzes/types";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import "./DashboardPage.css";

function DashboardPage() {
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAuthToken());
  const userQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    enabled: isAuthenticated,
  });
  const attemptsQuery = useQuery<QuizAttemptSummary[]>({
    queryKey: ["attempts", "me"],
    queryFn: getMyAttempts,
    enabled: isAuthenticated,
  });
  const quizzesQuery = useQuery<Quiz[]>({
    queryKey: ["quizzes"],
    queryFn: getQuizzes,
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return <Navigate to="/login?returnTo=%2Fdashboard" replace />;
  }

  const attempts = attemptsQuery.data ?? [];
  const quizzes = quizzesQuery.data ?? [];
  const quizTitles = new Map(quizzes.map((quiz) => [quiz._id, quiz.title]));
  const average = attempts.length
    ? Math.round(
        attempts.reduce((total, attempt) => total + attempt.percentage, 0) /
          attempts.length,
      )
    : 0;
  const best = attempts.length
    ? Math.max(...attempts.map((attempt) => attempt.percentage))
    : 0;

  const handleLogout = () => {
    clearAuthSession();
    navigate("/", { replace: true });
  };

  return (
    <div className="dashboard-page">
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="Quiz App home">
          <span className="brand-mark">Q</span>
          <span>Quiz App</span>
        </Link>
        <nav className="account-actions" aria-label="Account">
          <AdminWorkspaceLink />
          <button className="dashboard-logout" type="button" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-heading" aria-labelledby="dashboard-title">
          <div className="hero-kicker">
            <span>Member area</span>
            <span className="hero-kicker-line" />
            <span>Activity</span>
          </div>
          <h1 id="dashboard-title">
            Your
            <span>dashboard.</span>
          </h1>
          {userQuery.data && (
            <p className="dashboard-welcome">
              {userQuery.data.username}
              {userQuery.data.isAdmin && (
                <span className="dashboard-role">Administrator</span>
              )}
            </p>
          )}
          {userQuery.isError && (
            <p className="dashboard-user-error" role="alert">
              Could not load your account: {userQuery.error.message}
            </p>
          )}
        </section>

        <section className="dashboard-stats" aria-label="Quiz statistics">
          <div className="dashboard-stat">
            <span>Attempts</span>
            <strong>{String(attempts.length).padStart(2, "0")}</strong>
          </div>
          <div className="dashboard-stat">
            <span>Average</span>
            <strong>{average}%</strong>
          </div>
          <div className="dashboard-stat">
            <span>Best score</span>
            <strong>{best}%</strong>
          </div>
        </section>

        <section className="dashboard-history" aria-labelledby="history-title">
          <div className="dashboard-history-heading">
            <h2 id="history-title">Recent attempts</h2>
            <Link to="/">Browse quizzes ↗</Link>
          </div>

          {attemptsQuery.isPending && (
            <p className="dashboard-state" aria-label="Loading attempts">
              Loading attempts...
            </p>
          )}

          {attemptsQuery.isError && (
            <p className="dashboard-state" role="alert">
              {attemptsQuery.error.message}
            </p>
          )}

          {!attemptsQuery.isPending &&
            !attemptsQuery.isError &&
            attempts.length === 0 && (
              <div className="dashboard-empty">
                <p>You have not completed a quiz yet.</p>
                <Link className="dashboard-start" to="/">
                  Find your first challenge <span aria-hidden="true">↗</span>
                </Link>
              </div>
            )}

          {!attemptsQuery.isPending && attempts.length > 0 && (
            <div className="dashboard-attempt-list">
              {attempts.map((attempt) => (
                <Link
                  className="dashboard-attempt"
                  to={`/quizzes/${attempt.quizId}`}
                  key={`${attempt.quizId}-${attempt.creationDate}`}
                >
                  <div>
                    <span className="dashboard-attempt-date">
                      {new Intl.DateTimeFormat("en", {
                        month: "short",
                        day: "2-digit",
                        year: "numeric",
                      }).format(new Date(attempt.creationDate))}
                    </span>
                    <strong>
                      {quizTitles.get(attempt.quizId) ?? "Quiz"}
                    </strong>
                  </div>
                  <div className="dashboard-score">
                    <strong>{attempt.percentage}%</strong>
                    <span>
                      {attempt.score}/{attempt.totalQuestions} correct
                    </span>
                  </div>
                  <span aria-hidden="true">↗</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default DashboardPage;
