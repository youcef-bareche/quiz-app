import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearAuthSession } from "../api/auth-session";
import { getAdminQuizzes } from "../api/quiz.api";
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
    queryKey: ["admin", "quizzes"],
    queryFn: getAdminQuizzes,
  });
  const quizzes = quizzesQuery.data ?? [];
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
  const displayedQuizzes =
    activeSection === "overview" ? recentQuizzes : [...quizzes].sort(
      (first, second) =>
        new Date(second.creationDate ?? 0).getTime() -
        new Date(first.creationDate ?? 0).getTime(),
    );
  const publishedQuizCount = quizzes.filter((quiz) => quiz.isPublished).length;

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

        {activeSection === "overview" || activeSection === "quizzes" ? (
          <>
            {activeSection === "overview" && (
              <section className="admin-summary-grid" aria-label="Overview summary">
                <article className="admin-summary-card">
                  <span>Total quizzes</span>
                  <strong>
                    {quizzesQuery.isPending ? "—" : quizzes.length}
                  </strong>
                  <small>Published and draft quizzes</small>
                </article>
                <article className="admin-summary-card admin-summary-accent">
                  <span>Published</span>
                  <strong>
                    {quizzesQuery.isPending ? "—" : publishedQuizCount}
                  </strong>
                  <small>Visible to players</small>
                </article>
                <article className="admin-summary-card">
                  <span>Drafts</span>
                  <strong>
                    {quizzesQuery.isPending
                      ? "—"
                      : quizzes.length - publishedQuizCount}
                  </strong>
                  <small>Not yet published</small>
                </article>
              </section>
            )}

            <section className="admin-recent" aria-labelledby="admin-quizzes-title">
              <div className="admin-section-heading">
                <div>
                  <p className="admin-eyebrow">
                    {activeSection === "overview" ? "Latest content" : "Quiz library"}
                  </p>
                  <h2 id="admin-quizzes-title">
                    {activeSection === "overview" ? "Recent quizzes" : "All quizzes"}
                  </h2>
                </div>
                {activeSection === "overview" && (
                  <button
                    type="button"
                    className="admin-text-button"
                    onClick={() => setActiveSection("quizzes")}
                  >
                    View all quizzes <span aria-hidden="true">↗</span>
                  </button>
                )}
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
                displayedQuizzes.length === 0 && (
                  <p className="admin-feedback">
                    No quizzes yet.
                  </p>
                )}
              {!quizzesQuery.isPending &&
                !quizzesQuery.isError &&
                displayedQuizzes.length > 0 && (
                  <div className="admin-quiz-list">
                    {displayedQuizzes.map((quiz, index) => (
                      <article className="admin-quiz-row" key={quiz._id}>
                        <span className="admin-quiz-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="admin-quiz-info">
                          <h3>{quiz.title}</h3>
                          <p>{quiz.description || "No description"}</p>
                        </div>
                        <span
                          className={
                            quiz.isPublished
                              ? "admin-published-badge"
                              : "admin-published-badge is-draft"
                          }
                        >
                          {quiz.isPublished ? "Published" : "Draft"}
                        </span>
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
