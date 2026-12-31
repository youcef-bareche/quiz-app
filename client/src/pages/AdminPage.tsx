import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearAuthSession } from "../api/auth-session";
import { getQuizById, getQuizzes } from "../api/quiz.api";
import type { Quiz } from "../features/quizzes/types";
import "./AdminPage.css";

const sections = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "quizzes", label: "Quizzes", icon: "▤" },
  { id: "questions", label: "Questions", icon: "☷" },
  { id: "composition", label: "Quiz composition", icon: "⠿" },
] as const;

type AdminSection = (typeof sections)[number]["id"];

function AdminPage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const quizzesQuery = useQuery<Quiz[]>({
    queryKey: ["quizzes"],
    queryFn: getQuizzes,
  });
  const quizzes = quizzesQuery.data ?? [];
  const questionQueries = useQueries({
    queries: quizzes.map((quiz) => ({
      queryKey: ["quiz", quiz._id],
      queryFn: () => getQuizById(quiz._id),
    })),
  });
  const questionCountReady = questionQueries.every((query) => query.isSuccess);
  const questionCount = questionCountReady
    ? questionQueries.reduce(
        (total, query) => total + query.data.questions.length,
        0,
      )
    : null;
  const recentQuizzes = [...quizzes]
    .sort((first, second) => {
      const firstDate = first.creationDate
        ? new Date(first.creationDate).getTime()
        : 0;
      const secondDate = second.creationDate
        ? new Date(second.creationDate).getTime()
        : 0;
      return secondDate - firstDate;
    })
    .slice(0, 5);

  const handleLogout = () => {
    clearAuthSession();
    navigate("/", { replace: true });
  };

  const selectedSection = sections.find(
    (section) => section.id === activeSection,
  )!;

  return (
    <div className="admin-dashboard">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/" aria-label="Quiz App home">
          <span className="brand-mark">Q</span>
          <span>Quiz App</span>
        </Link>

        <div className="admin-sidebar-label">Workspace</div>
        <nav className="admin-navigation" aria-label="Admin dashboard">
          {sections.map((section) => (
            <button
              className={
                activeSection === section.id
                  ? "admin-nav-item is-active"
                  : "admin-nav-item"
              }
              type="button"
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              aria-current={activeSection === section.id ? "page" : undefined}
            >
              <span className="admin-nav-icon" aria-hidden="true">
                {section.icon}
              </span>
              {section.label}
              {section.id === "quizzes" && (
                <span className="admin-nav-count">{quizzes.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/">← Back to site</Link>
          <button type="button" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="admin-content">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">Admin workspace</span>
            <span className="admin-breadcrumb"> / {selectedSection.label}</span>
          </div>
          <span className="admin-access-badge">Administrator</span>
        </header>

        <section className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">Quiz app management</p>
            <h1>{selectedSection.label}</h1>
          </div>
          {activeSection === "quizzes" && (
            <button
              className="admin-primary-button"
              type="button"
              disabled
              title="Quiz creation tools are coming soon"
            >
              Create quiz <span aria-hidden="true">＋</span>
            </button>
          )}
        </section>

        {activeSection === "overview" ? (
          <>
            <section className="admin-summary-grid" aria-label="Overview summary">
              <article className="admin-summary-card">
                <span>Published quizzes</span>
                <strong>
                  {quizzesQuery.isPending ? "—" : quizzes.length}
                </strong>
                <small>Available to players</small>
              </article>
              <article className="admin-summary-card admin-summary-accent">
                <span>Questions in published quizzes</span>
                <strong>
                  {questionCount === null ? "—" : questionCount}
                </strong>
                <small>Assigned question slots</small>
              </article>
              <article className="admin-summary-card">
                <span>Management sections</span>
                <strong>{sections.length}</strong>
                <small>Overview and content tools</small>
              </article>
            </section>

            <section className="admin-recent" aria-labelledby="recent-quizzes-title">
              <div className="admin-section-heading">
                <div>
                  <p className="admin-eyebrow">Latest content</p>
                  <h2 id="recent-quizzes-title">Recent quizzes</h2>
                </div>
                <button
                  type="button"
                  className="admin-text-button"
                  onClick={() => setActiveSection("quizzes")}
                >
                  View quizzes <span aria-hidden="true">↗</span>
                </button>
              </div>

              {quizzesQuery.isPending && (
                <p className="admin-feedback">Loading quizzes...</p>
              )}
              {quizzesQuery.isError && (
                <p className="admin-feedback admin-feedback-error" role="alert">
                  Could not load quizzes: {quizzesQuery.error.message}
                </p>
              )}
              {!quizzesQuery.isPending &&
                !quizzesQuery.isError &&
                recentQuizzes.length === 0 && (
                  <p className="admin-feedback">
                    No published quizzes yet. Quiz management tools are coming
                    soon.
                  </p>
                )}
              {!quizzesQuery.isPending &&
                !quizzesQuery.isError &&
                recentQuizzes.length > 0 && (
                  <div className="admin-quiz-list">
                    {recentQuizzes.map((quiz, index) => (
                      <article className="admin-quiz-row" key={quiz._id}>
                        <span className="admin-quiz-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="admin-quiz-info">
                          <h3>{quiz.title}</h3>
                          <p>{quiz.description || "No description"}</p>
                        </div>
                        <span className="admin-published-badge">Published</span>
                        <span className="admin-quiz-date">
                          {quiz.creationDate
                            ? new Intl.DateTimeFormat("en", {
                                month: "short",
                                day: "2-digit",
                                year: "numeric",
                              }).format(new Date(quiz.creationDate))
                            : "—"}
                        </span>
                      </article>
                    ))}
                  </div>
                )}
            </section>
          </>
        ) : (
          <section className="admin-coming-soon">
            <span className="admin-coming-icon" aria-hidden="true">
              {selectedSection.icon}
            </span>
            <p className="admin-eyebrow">Coming next</p>
            <h2>{selectedSection.label} tools</h2>
            <p>
              This section is part of the admin workspace. Its management
              features will be added next.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminPage;
