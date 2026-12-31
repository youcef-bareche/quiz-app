import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearAuthSession } from "../api/auth-session";
import {
  createQuiz,
  deleteQuiz,
  getAdminQuizzes,
  updateQuiz,
  updateQuizPublication,
} from "../api/quiz.api";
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
  const queryClient = useQueryClient();
  const quizDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [quizModalMode, setQuizModalMode] = useState<"create" | "edit" | null>(
    null,
  );
  const [quizBeingEdited, setQuizBeingEdited] = useState<Quiz | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const closeQuizModal = () => {
    setQuizModalMode(null);
    setQuizBeingEdited(null);
    setQuizTitle("");
    setQuizDescription("");
    setTitleError(null);
  };
  const refreshAfterSave = async () => {
    closeQuizModal();
    await queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] });
  };
  const quizzesQuery = useQuery<Quiz[]>({
    queryKey: ["admin", "quizzes"],
    queryFn: getAdminQuizzes,
  });
  const createQuizMutation = useMutation({
    mutationFn: createQuiz,
    onSuccess: refreshAfterSave,
  });
  const updateQuizMutation = useMutation({
    mutationFn: ({
      quizId,
      input,
    }: {
      quizId: string;
      input: { title: string; description?: string };
    }) => updateQuiz(quizId, input),
    onSuccess: refreshAfterSave,
  });
  const publicationMutation = useMutation({
    mutationFn: ({
      quizId,
      isPublished,
    }: {
      quizId: string;
      isPublished: boolean;
    }) => updateQuizPublication(quizId, isPublished),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quizzes"] }),
      ]);
    },
  });
  const deleteQuizMutation = useMutation({
    mutationFn: deleteQuiz,
    onSuccess: async () => {
      setQuizToDelete(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quizzes"] }),
      ]);
    },
  });

  useEffect(() => {
    const dialog = quizDialogRef.current;
    if (!dialog) {
      return;
    }

    if (quizModalMode && !dialog.open) {
      dialog.showModal();
    } else if (!quizModalMode && dialog.open) {
      dialog.close();
    }
  }, [quizModalMode]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) {
      return;
    }

    if (quizToDelete && !dialog.open) {
      dialog.showModal();
    } else if (!quizToDelete && dialog.open) {
      dialog.close();
    }
  }, [quizToDelete]);

  const handleSaveQuiz = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = quizTitle.trim();
    if (title.length < 3) {
      setTitleError("Title must be at least 3 characters.");
      return;
    }

    setTitleError(null);
    const input = {
      title,
      description: quizDescription.trim() || undefined,
    };
    if (quizModalMode === "edit" && quizBeingEdited) {
      updateQuizMutation.mutate({ quizId: quizBeingEdited._id, input });
    } else if (quizModalMode === "create") {
      createQuizMutation.mutate(input);
    }
  };

  const activeMutation =
    quizModalMode === "edit" ? updateQuizMutation : createQuizMutation;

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
              onClick={() => {
                createQuizMutation.reset();
                updateQuizMutation.reset();
                setTitleError(null);
                setQuizBeingEdited(null);
                setQuizTitle("");
                setQuizDescription("");
                setQuizModalMode("create");
              }}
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
                        <span className="admin-quiz-date">
                          {quiz.creationDate
                            ? new Intl.DateTimeFormat("en", {
                                month: "short",
                                day: "2-digit",
                                year: "numeric",
                              }).format(new Date(quiz.creationDate))
                            : "—"}
                        </span>
                        <div className="admin-quiz-actions">
                          <span
                            className={
                              quiz.isPublished
                                ? "admin-published-badge"
                                : "admin-published-badge is-draft"
                            }
                          >
                            {quiz.isPublished ? "Published" : "Draft"}
                          </span>
                          <button
                            className="admin-quiz-edit"
                            type="button"
                            disabled={
                              publicationMutation.isPending ||
                              (!quiz.isPublished && (quiz.questionCount ?? 0) === 0)
                            }
                            title={
                              !quiz.isPublished && (quiz.questionCount ?? 0) === 0
                                ? "Add at least one question before publishing"
                                : undefined
                            }
                            onClick={() => {
                              publicationMutation.reset();
                              publicationMutation.mutate({
                                quizId: quiz._id,
                                isPublished: !quiz.isPublished,
                              });
                            }}
                          >
                            {publicationMutation.isPending &&
                            publicationMutation.variables?.quizId === quiz._id
                              ? quiz.isPublished
                                ? "Unpublishing..."
                                : "Publishing..."
                              : quiz.isPublished
                                ? "Unpublish"
                                : "Publish"}
                          </button>
                          {!quiz.isPublished && (quiz.questionCount ?? 0) === 0 && (
                            <span className="admin-publish-hint">
                              Add questions to publish
                            </span>
                          )}
                          <button
                            className="admin-quiz-edit"
                            type="button"
                            onClick={() => {
                              createQuizMutation.reset();
                              updateQuizMutation.reset();
                              setTitleError(null);
                              setQuizBeingEdited(quiz);
                              setQuizTitle(quiz.title);
                              setQuizDescription(quiz.description ?? "");
                              setQuizModalMode("edit");
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="admin-quiz-delete"
                            type="button"
                            onClick={() => {
                              deleteQuizMutation.reset();
                              setQuizToDelete(quiz);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                        {publicationMutation.isError &&
                          publicationMutation.variables?.quizId === quiz._id && (
                            <p
                              className="admin-publication-error"
                              role="alert"
                            >
                              Could not update publication status:{" "}
                              {publicationMutation.error.message}
                            </p>
                          )}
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

      <dialog
        className="admin-create-dialog"
        ref={quizDialogRef}
        aria-labelledby="quiz-modal-title"
        onClose={() => setQuizModalMode(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeQuizModal();
          }
        }}
      >
        <form className="admin-create-form" onSubmit={handleSaveQuiz}>
          <div className="admin-modal-heading">
            <div>
              <p className="admin-eyebrow">
                {quizModalMode === "edit" ? "Edit content" : "New content"}
              </p>
              <h2 id="quiz-modal-title">
                {quizModalMode === "edit" ? "Edit quiz" : "Create quiz"}
              </h2>
            </div>
            <button
              className="admin-modal-close"
              type="button"
              aria-label="Close dialog"
              disabled={activeMutation.isPending}
              onClick={closeQuizModal}
            >
              ×
            </button>
          </div>

          <label className="admin-form-field" htmlFor="new-quiz-title">
            <span>Title <span aria-hidden="true">*</span></span>
            <input
              id="new-quiz-title"
              autoFocus
              required
              minLength={3}
              value={quizTitle}
              onChange={(event) => setQuizTitle(event.target.value)}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? "new-quiz-title-error" : undefined}
            />
            {titleError && (
              <span className="admin-form-error" id="new-quiz-title-error" role="alert">
                {titleError}
              </span>
            )}
          </label>

          <label className="admin-form-field" htmlFor="new-quiz-description">
            <span>Description <span className="admin-optional-label">Optional</span></span>
            <textarea
              id="new-quiz-description"
              rows={4}
              maxLength={500}
              value={quizDescription}
              onChange={(event) => setQuizDescription(event.target.value)}
            />
            <span className="admin-character-count">
              {quizDescription.length}/500
            </span>
          </label>

          {activeMutation.isError && (
            <p className="admin-form-error" role="alert">
              {activeMutation.error.message}
            </p>
          )}

          <div className="admin-modal-actions">
            <button
              className="admin-secondary-button"
              type="button"
              disabled={activeMutation.isPending}
              onClick={closeQuizModal}
            >
              Cancel
            </button>
            <button
              className="admin-primary-button"
              type="submit"
              disabled={activeMutation.isPending}
            >
              {activeMutation.isPending
                ? quizModalMode === "edit"
                  ? "Saving..."
                  : "Creating..."
                : quizModalMode === "edit"
                  ? "Save Changes"
                  : "Create Quiz"}
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        className="admin-create-dialog"
        ref={deleteDialogRef}
        aria-labelledby="delete-quiz-title"
        onCancel={(event) => {
          if (deleteQuizMutation.isPending) {
            event.preventDefault();
          }
        }}
        onClose={() => setQuizToDelete(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget && !deleteQuizMutation.isPending) {
            setQuizToDelete(null);
          }
        }}
      >
        <form
          className="admin-create-form admin-delete-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (quizToDelete) {
              deleteQuizMutation.mutate(quizToDelete._id);
            }
          }}
        >
          <div className="admin-modal-heading">
            <div>
              <p className="admin-eyebrow">Remove content</p>
              <h2 id="delete-quiz-title">Delete quiz?</h2>
            </div>
            <button
              className="admin-modal-close"
              type="button"
              aria-label="Close dialog"
              disabled={deleteQuizMutation.isPending}
              onClick={() => setQuizToDelete(null)}
            >
              ×
            </button>
          </div>
          <p className="admin-delete-confirmation">
            Delete <strong>{quizToDelete?.title}</strong>? This action cannot be
            undone. Its question assignments will also be removed.
          </p>
          {deleteQuizMutation.isError && (
            <p className="admin-form-error" role="alert">
              Could not delete quiz: {deleteQuizMutation.error.message}
            </p>
          )}
          <div className="admin-modal-actions">
            <button
              className="admin-secondary-button"
              type="button"
              disabled={deleteQuizMutation.isPending}
              onClick={() => setQuizToDelete(null)}
            >
              Cancel
            </button>
            <button
              className="admin-danger-button"
              type="submit"
              disabled={deleteQuizMutation.isPending}
            >
              {deleteQuizMutation.isPending ? "Deleting..." : "Delete quiz"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default AdminPage;
