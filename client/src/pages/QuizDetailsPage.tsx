import { Link, useNavigate, useParams } from "react-router-dom";
import { getQuizById } from "../api/quiz.api";
import type { QuizDetails } from "../features/quizzes/types";
import { useQuery } from "@tanstack/react-query";
import { getAuthToken } from "../api/auth-session";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import "./QuizDetailsPage.css";

function QuizDetailsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const {data: quizDetails, isPending, isError, error} = useQuery<QuizDetails>({
    queryKey: ["quiz", quizId],
    queryFn: () => getQuizById(quizId!),
    enabled: Boolean(quizId),
  });

  const isAuthenticated = Boolean(getAuthToken());
  const estimatedMinutes = (quizDetails?.questions.length ?? 0) === 0
    ? 0
    : Math.max(1, Math.ceil((quizDetails?.questions.length ?? 0) * 0.75));
  const estimatedTime =
    estimatedMinutes === 1 ? "About 1 min" : `About ${estimatedMinutes} mins`;

  return (
    <div className="details-page">
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="Quiz App home">
          <span className="brand-mark">Q</span>
          <span>Quiz App</span>
        </Link>
        {isAuthenticated ? (
          <nav className="account-actions" aria-label="Account">
            <Link className="login-link" to="/dashboard">
              Account
              <span aria-hidden="true">↗</span>
            </Link>
            <AdminWorkspaceLink />
          </nav>
        ) : (
          <nav className="auth-links" aria-label="Account">
            <Link className="login-link" to="/login">Log in</Link>
            <Link className="signup-link" to="/signup">
              Sign up
              <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        )}
      </header>

      {isPending && (
        <main className="details-loading" aria-label="Loading quiz details">
          <div className="details-kicker-skeleton" />
          <div className="details-title-skeleton" />
          <div className="details-panel-skeleton" />
        </main>
      )}

      {isError && (
        <main className="details-state" role="alert">
          <div className="hero-kicker">
            <span>Quiz unavailable</span>
            <span className="hero-kicker-line" />
            <Link to="/">All quizzes</Link>
          </div>
          <h1>Something went wrong.</h1>
          <p>{error.message}</p>
          <Link className="details-back-link" to="/">← Back to quizzes</Link>
        </main>
      )}

      {!isPending && !isError && quizDetails && (
        <main>
          <section className="details-hero" aria-labelledby="details-title">
            <div className="details-kicker">
              <Link to="/">All quizzes</Link>
              <span className="details-kicker-line" />
              <span>Quiz briefing</span>
            </div>
            <div className="details-title-row">
              <h1 id="details-title">{quizDetails.quiz.title}</h1>
              <span className="details-index" aria-label="Quiz number">01</span>
            </div>
          </section>

          <section className="details-content" aria-label="Quiz information">
            <div className="details-description">
              <span className="details-label">The challenge</span>
              <p>{quizDetails.quiz.description}</p>
            </div>

            <aside className="details-summary">
              <div className="details-stat">
                <span>Questions</span>
                <strong>{String(quizDetails.questions.length).padStart(2, "0")}</strong>
              </div>
              <div className="details-stat">
                <span>Format</span>
                <strong>Multi choice</strong>
              </div>
              <div className="details-stat">
                <span>Estimated time</span>
                <strong>{estimatedTime}</strong>
              </div>
              {isAuthenticated ? (
                <p className="details-save-note">
                  <span aria-hidden="true">●</span>
                  Progress and results will be saved to your account.
                </p>
              ) : (
                <p className="details-save-note">
                  <span aria-hidden="true">○</span>
                  <span>
                    Continue as guest, or{" "}
                    <Link to={`/login?returnTo=${encodeURIComponent(`/quizzes/${quizId}/take`)}`}>
                      log in to save progress
                    </Link>
                    .
                  </span>
                </p>
              )}
              <button
                className="details-start-button"
                type="button"
                onClick={() => navigate(`/quizzes/${quizId}/take`)}
                disabled={!quizId}
              >
                <span>{isAuthenticated ? "Begin quiz" : "Continue as guest"}</span>
                <span aria-hidden="true">↗</span>
              </button>
            </aside>
          </section>
        </main>
      )}
    </div>
  );
}

export default QuizDetailsPage;