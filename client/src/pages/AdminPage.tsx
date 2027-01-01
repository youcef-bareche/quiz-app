import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearAuthSession } from "../api/auth-session";
import {
  createQuestion,
  deleteQuestion,
  getAdminQuestions,
  updateQuestion,
  type QuestionInput,
} from "../api/question.api";
import {
  createQuiz,
  deleteQuiz,
  assignQuestionsToQuiz,
  getAdminQuizzes,
  getQuizQuestions,
  removeQuestionFromQuiz,
  reorderQuizQuestion,
  updateQuiz,
  updateQuizPublication,
} from "../api/quiz.api";
import type { AdminQuestion, Question, Quiz } from "../features/quizzes/types";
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
  const questionDialogRef = useRef<HTMLDialogElement>(null);
  const deleteQuestionDialogRef = useRef<HTMLDialogElement>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [compositionQuizId, setCompositionQuizId] = useState("");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [quizModalMode, setQuizModalMode] = useState<"create" | "edit" | null>(
    null,
  );
  const [quizBeingEdited, setQuizBeingEdited] = useState<Quiz | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [questionModalMode, setQuestionModalMode] = useState<
    "create" | "edit" | null
  >(null);
  const [questionBeingEdited, setQuestionBeingEdited] =
    useState<AdminQuestion | null>(null);
  const [questionToDelete, setQuestionToDelete] =
    useState<AdminQuestion | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [questionOptions, setQuestionOptions] = useState(["", "", ""]);
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [questionTextError, setQuestionTextError] = useState<string | null>(
    null,
  );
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
  const closeQuestionModal = () => {
    setQuestionModalMode(null);
    setQuestionBeingEdited(null);
    setQuestionText("");
    setQuestionOptions(["", "", ""]);
    setCorrectAnswer(0);
    setQuestionTextError(null);
  };
  const refreshAfterQuestionSave = async () => {
    closeQuestionModal();
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] }),
      queryClient.invalidateQueries({ queryKey: ["quiz"] }),
    ]);
  };
  const quizzesQuery = useQuery<Quiz[]>({
    queryKey: ["admin", "quizzes"],
    queryFn: getAdminQuizzes,
  });
  const questionsQuery = useQuery<AdminQuestion[]>({
    queryKey: ["admin", "questions"],
    queryFn: getAdminQuestions,
    enabled:
      activeSection === "questions" || activeSection === "composition",
  });
  const assignedQuestionsQuery = useQuery<Question[]>({
    queryKey: ["admin", "quiz-questions", compositionQuizId],
    queryFn: () => getQuizQuestions(compositionQuizId),
    enabled:
      activeSection === "composition" && Boolean(compositionQuizId),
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
  const createQuestionMutation = useMutation({
    mutationFn: createQuestion,
    onSuccess: refreshAfterQuestionSave,
  });
  const updateQuestionMutation = useMutation({
    mutationFn: ({
      questionId,
      input,
    }: {
      questionId: string;
      input: QuestionInput;
    }) => updateQuestion(questionId, input),
    onSuccess: refreshAfterQuestionSave,
  });
  const deleteQuestionMutation = useMutation({
    mutationFn: deleteQuestion,
    onSuccess: async () => {
      setQuestionToDelete(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "questions"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quiz"] }),
      ]);
    },
  });
  const assignQuestionsMutation = useMutation({
    mutationFn: ({
      quizId,
      questionIds,
    }: {
      quizId: string;
      questionIds: string[];
    }) => assignQuestionsToQuiz(quizId, questionIds),
    onSuccess: async (_result, variables) => {
      setSelectedQuestionIds([]);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "quiz-questions", variables.quizId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "questions"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quiz"] }),
      ]);
    },
  });
  const removeAssignedQuestionMutation = useMutation({
    mutationFn: ({
      quizId,
      questionId,
    }: {
      quizId: string;
      questionId: string;
    }) => removeQuestionFromQuiz(quizId, questionId),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "quiz-questions", variables.quizId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "questions"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quizzes"] }),
        queryClient.invalidateQueries({ queryKey: ["quiz"] }),
      ]);
    },
  });
  const reorderAssignedQuestionMutation = useMutation({
    mutationFn: ({
      quizId,
      questionId,
      order,
    }: {
      quizId: string;
      questionId: string;
      order: number;
    }) => reorderQuizQuestion(quizId, questionId, order),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "quiz-questions", variables.quizId],
        }),
        queryClient.invalidateQueries({ queryKey: ["quiz"] }),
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

  useEffect(() => {
    const dialog = questionDialogRef.current;
    if (!dialog) {
      return;
    }

    if (questionModalMode && !dialog.open) {
      dialog.showModal();
    } else if (!questionModalMode && dialog.open) {
      dialog.close();
    }
  }, [questionModalMode]);

  useEffect(() => {
    const dialog = deleteQuestionDialogRef.current;
    if (!dialog) {
      return;
    }

    if (questionToDelete && !dialog.open) {
      dialog.showModal();
    } else if (!questionToDelete && dialog.open) {
      dialog.close();
    }
  }, [questionToDelete]);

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

  const handleSaveQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = questionText.trim();
    if (text.length < 3) {
      setQuestionTextError("Question must be at least 3 characters.");
      return;
    }

    const options = questionOptions.map((option) => option.trim());
    if (
      options.length < 3 ||
      options.length > 5 ||
      options.some((option) => option.length === 0)
    ) {
      setQuestionTextError("Provide 3 to 5 non-empty answer options.");
      return;
    }

    setQuestionTextError(null);
    const input = { text, options, correctAnswer };
    if (questionModalMode === "edit" && questionBeingEdited) {
      updateQuestionMutation.mutate({
        questionId: questionBeingEdited._id,
        input,
      });
    } else if (questionModalMode === "create") {
      createQuestionMutation.mutate(input);
    }
  };

  const activeMutation =
    quizModalMode === "edit" ? updateQuizMutation : createQuizMutation;
  const activeQuestionMutation =
    questionModalMode === "edit"
      ? updateQuestionMutation
      : createQuestionMutation;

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
  const assignedQuestionIds = new Set(
    (assignedQuestionsQuery.data ?? []).map((question) => question._id),
  );
  const availableQuestions =
    assignedQuestionsQuery.data && questionsQuery.data
      ? questionsQuery.data.filter(
          (question) => !assignedQuestionIds.has(question._id),
        )
      : [];

  useEffect(() => {
    if (quizzes.length === 0) {
      setCompositionQuizId("");
      return;
    }

    if (!quizzes.some((quiz) => quiz._id === compositionQuizId)) {
      setCompositionQuizId(quizzes[0]._id);
    }
  }, [compositionQuizId, quizzes]);

  useEffect(() => {
    setSelectedQuestionIds([]);
  }, [compositionQuizId]);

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
          {(activeSection === "quizzes" || activeSection === "questions") && (
            <button
              className="admin-primary-button"
              type="button"
              onClick={
                activeSection === "quizzes"
                  ? () => {
                      createQuizMutation.reset();
                      updateQuizMutation.reset();
                      setTitleError(null);
                      setQuizBeingEdited(null);
                      setQuizTitle("");
                      setQuizDescription("");
                      setQuizModalMode("create");
                    }
                  : () => {
                      createQuestionMutation.reset();
                      updateQuestionMutation.reset();
                      setQuestionTextError(null);
                      setQuestionBeingEdited(null);
                      setQuestionText("");
                      setQuestionOptions(["", "", ""]);
                      setCorrectAnswer(0);
                      setQuestionModalMode("create");
                    }
              }
            >
              Create {activeSection === "quizzes" ? "quiz" : "question"}{" "}
              <span aria-hidden="true">＋</span>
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
        ) : activeSection === "questions" ? (
          <section className="admin-recent" aria-labelledby="admin-questions-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Question library</p>
                <h2 id="admin-questions-title">All questions</h2>
              </div>
            </div>

            {questionsQuery.isPending && (
              <p className="admin-feedback">Loading questions...</p>
            )}
            {questionsQuery.isError && (
              <p className="admin-feedback admin-feedback-error" role="alert">
                Could not load questions: {questionsQuery.error.message}
              </p>
            )}
            {!questionsQuery.isPending &&
              !questionsQuery.isError &&
              questionsQuery.data?.length === 0 && (
                <p className="admin-feedback">
                  No questions yet. Create a question to get started.
                </p>
              )}
            {!questionsQuery.isPending &&
              !questionsQuery.isError &&
              (questionsQuery.data?.length ?? 0) > 0 && (
                <div className="admin-question-list">
                  {questionsQuery.data?.map((question, index) => (
                    <article className="admin-question-row" key={question._id}>
                      <span className="admin-quiz-index">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="admin-question-info">
                        <h3>{question.text}</h3>
                        <ul>
                          {question.options.map((option) => (
                            <li
                              className={
                                option._id === question.correctAnswer
                                  ? "is-correct"
                                  : undefined
                              }
                              key={option._id}
                            >
                              {option.text}
                              {option._id === question.correctAnswer && (
                                <span> · Correct answer</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="admin-question-actions">
                        <button
                          className="admin-quiz-edit"
                          type="button"
                          onClick={() => {
                            createQuestionMutation.reset();
                            updateQuestionMutation.reset();
                            setQuestionTextError(null);
                            setQuestionBeingEdited(question);
                            setQuestionText(question.text);
                            setQuestionOptions(
                              question.options.map((option) => option.text),
                            );
                            setCorrectAnswer(
                              Math.max(
                                0,
                                question.options.findIndex(
                                  (option) =>
                                    option._id === question.correctAnswer,
                                ),
                              ),
                            );
                            setQuestionModalMode("edit");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="admin-quiz-delete"
                          type="button"
                          onClick={() => {
                            deleteQuestionMutation.reset();
                            setQuestionToDelete(question);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                      {deleteQuestionMutation.isError &&
                        deleteQuestionMutation.variables === question._id && (
                          <p className="admin-question-error" role="alert">
                            Could not delete question:{" "}
                            {deleteQuestionMutation.error.message}
                          </p>
                        )}
                    </article>
                  ))}
                </div>
              )}
          </section>
        ) : activeSection === "composition" ? (
          <section
            className="admin-recent admin-composition"
            aria-labelledby="admin-composition-title"
          >
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Build a quiz</p>
                <h2 id="admin-composition-title">Assign questions</h2>
              </div>
            </div>

            <label
              className="admin-form-field admin-composition-quiz"
              htmlFor="composition-quiz"
            >
              <span>Select a quiz</span>
              <select
                id="composition-quiz"
                value={compositionQuizId}
                disabled={
                  quizzesQuery.isPending ||
                  quizzes.length === 0 ||
                  assignQuestionsMutation.isPending ||
                  removeAssignedQuestionMutation.isPending ||
                  reorderAssignedQuestionMutation.isPending
                }
                onChange={(event) => {
                  setCompositionQuizId(event.target.value);
                  setSelectedQuestionIds([]);
                  assignQuestionsMutation.reset();
                  removeAssignedQuestionMutation.reset();
                  reorderAssignedQuestionMutation.reset();
                }}
              >
                {quizzes.length === 0 && (
                  <option value="">
                    {quizzesQuery.isPending ? "Loading quizzes..." : "No quizzes available"}
                  </option>
                )}
                {quizzes.map((quiz) => (
                  <option key={quiz._id} value={quiz._id}>
                    {quiz.title}
                  </option>
                ))}
              </select>
            </label>

            {quizzesQuery.isError && (
              <p className="admin-feedback admin-feedback-error" role="alert">
                Could not load quizzes: {quizzesQuery.error.message}
              </p>
            )}
            {!quizzesQuery.isPending &&
              !quizzesQuery.isError &&
              quizzes.length === 0 && (
                <p className="admin-feedback">
                  Create a quiz before assigning questions.
                </p>
              )}

            {compositionQuizId && (
              <>
                <div className="admin-composition-columns">
                  <section
                    className="admin-composition-panel"
                    aria-labelledby="assigned-questions-title"
                  >
                    <div className="admin-composition-panel-heading">
                      <h3 id="assigned-questions-title">Assigned questions</h3>
                      <span>
                        {assignedQuestionsQuery.data?.length ?? 0}
                      </span>
                    </div>
                    {assignedQuestionsQuery.isPending && (
                      <p className="admin-feedback">Loading assigned questions...</p>
                    )}
                    {assignedQuestionsQuery.isError && (
                      <p className="admin-feedback admin-feedback-error" role="alert">
                        Could not load assigned questions:{" "}
                        {assignedQuestionsQuery.error.message}
                      </p>
                    )}
                    {reorderAssignedQuestionMutation.isPending && (
                      <p className="admin-feedback" role="status" aria-live="polite">
                        Saving question order...
                      </p>
                    )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      assignedQuestionsQuery.data?.length === 0 && (
                        <p className="admin-feedback">
                          This quiz has no assigned questions yet.
                        </p>
                      )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      (assignedQuestionsQuery.data?.length ?? 0) > 0 && (
                        <ol className="admin-assigned-question-list">
                          {assignedQuestionsQuery.data?.map((question, index) => (
                            <li key={question._id}>
                              <span>{String(question.order + 1).padStart(2, "0")}</span>
                              <div>
                                <strong>{question.text}</strong>
                                <small>{question.options.length} answer options</small>
                                {removeAssignedQuestionMutation.isError &&
                                  removeAssignedQuestionMutation.variables?.questionId ===
                                    question._id && (
                                    <small className="admin-unassign-error" role="alert">
                                      Could not remove question:{" "}
                                      {removeAssignedQuestionMutation.error.message}
                                    </small>
                                  )}
                                {reorderAssignedQuestionMutation.isError &&
                                  reorderAssignedQuestionMutation.variables
                                    ?.questionId === question._id && (
                                    <small className="admin-unassign-error" role="alert">
                                      Could not update order:{" "}
                                      {reorderAssignedQuestionMutation.error.message}
                                    </small>
                                  )}
                              </div>
                              <div className="admin-assigned-question-actions">
                                <button
                                  className="admin-quiz-edit"
                                  type="button"
                                  aria-label={`Move question ${index + 1} up`}
                                  disabled={
                                    index === 0 ||
                                    reorderAssignedQuestionMutation.isPending ||
                                    removeAssignedQuestionMutation.isPending ||
                                    assignQuestionsMutation.isPending
                                  }
                                  onClick={() => {
                                    reorderAssignedQuestionMutation.reset();
                                    reorderAssignedQuestionMutation.mutate({
                                      quizId: compositionQuizId,
                                      questionId: question._id,
                                      order: question.order - 1,
                                    });
                                  }}
                                >
                                  Move up
                                </button>
                                <button
                                  className="admin-quiz-edit"
                                  type="button"
                                  aria-label={`Move question ${index + 1} down`}
                                  disabled={
                                    index ===
                                      (assignedQuestionsQuery.data?.length ?? 0) - 1 ||
                                    reorderAssignedQuestionMutation.isPending ||
                                    removeAssignedQuestionMutation.isPending ||
                                    assignQuestionsMutation.isPending
                                  }
                                  onClick={() => {
                                    reorderAssignedQuestionMutation.reset();
                                    reorderAssignedQuestionMutation.mutate({
                                      quizId: compositionQuizId,
                                      questionId: question._id,
                                      order: question.order + 1,
                                    });
                                  }}
                                >
                                  Move down
                                </button>
                                <button
                                  className="admin-quiz-delete"
                                  type="button"
                                  disabled={
                                    removeAssignedQuestionMutation.isPending ||
                                    reorderAssignedQuestionMutation.isPending ||
                                    assignQuestionsMutation.isPending
                                  }
                                  onClick={() => {
                                    removeAssignedQuestionMutation.reset();
                                    removeAssignedQuestionMutation.mutate({
                                      quizId: compositionQuizId,
                                      questionId: question._id,
                                    });
                                  }}
                                >
                                  {removeAssignedQuestionMutation.isPending &&
                                  removeAssignedQuestionMutation.variables
                                    ?.questionId === question._id
                                    ? "Removing..."
                                    : "Remove"}
                                </button>
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                  </section>

                  <section
                    className="admin-composition-panel"
                    aria-labelledby="available-questions-title"
                  >
                    <div className="admin-composition-panel-heading">
                      <h3 id="available-questions-title">Available questions</h3>
                      <span>{availableQuestions.length}</span>
                    </div>
                    {assignedQuestionsQuery.isPending && (
                      <p className="admin-feedback">
                        Checking current assignments...
                      </p>
                    )}
                    {assignedQuestionsQuery.isError && (
                      <p className="admin-feedback admin-feedback-error" role="alert">
                        Available questions cannot be determined until assignments load.
                      </p>
                    )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      questionsQuery.isPending && (
                      <p className="admin-feedback">Loading questions...</p>
                    )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      questionsQuery.isError && (
                      <p className="admin-feedback admin-feedback-error" role="alert">
                        Could not load questions: {questionsQuery.error.message}
                      </p>
                    )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      !questionsQuery.isPending &&
                      !questionsQuery.isError &&
                      availableQuestions.length === 0 && (
                        <p className="admin-feedback">
                          {questionsQuery.data?.length === 0
                            ? "There are no questions in the library yet."
                            : "All questions are already assigned to this quiz."}
                        </p>
                      )}
                    {!assignedQuestionsQuery.isPending &&
                      !assignedQuestionsQuery.isError &&
                      !questionsQuery.isPending &&
                      !questionsQuery.isError &&
                      availableQuestions.length > 0 && (
                        <div className="admin-available-question-list">
                          {availableQuestions.map((question) => (
                            <label
                              className="admin-available-question"
                              key={question._id}
                            >
                              <input
                                type="checkbox"
                                checked={selectedQuestionIds.includes(question._id)}
                                disabled={
                                  assignQuestionsMutation.isPending ||
                                  removeAssignedQuestionMutation.isPending ||
                                  reorderAssignedQuestionMutation.isPending
                                }
                                onChange={(event) => {
                                  setSelectedQuestionIds((current) =>
                                    event.target.checked
                                      ? [...current, question._id]
                                      : current.filter(
                                          (questionId) =>
                                            questionId !== question._id,
                                        ),
                                  );
                                }}
                              />
                              <span>
                                <strong>{question.text}</strong>
                                <small>{question.options.length} answer options</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                  </section>
                </div>

                {assignQuestionsMutation.isError && (
                  <p className="admin-form-error" role="alert">
                    Could not add questions: {assignQuestionsMutation.error.message}
                  </p>
                )}
                <div className="admin-composition-actions">
                  <span>
                    {selectedQuestionIds.length} selected
                  </span>
                  <button
                    className="admin-primary-button"
                    type="button"
                    disabled={
                      selectedQuestionIds.length === 0 ||
                      assignedQuestionsQuery.isPending ||
                      assignedQuestionsQuery.isError ||
                      questionsQuery.isPending ||
                      questionsQuery.isError ||
                      removeAssignedQuestionMutation.isPending ||
                      reorderAssignedQuestionMutation.isPending ||
                      assignQuestionsMutation.isPending
                    }
                    onClick={() => {
                      assignQuestionsMutation.mutate({
                        quizId: compositionQuizId,
                        questionIds: selectedQuestionIds,
                      });
                    }}
                  >
                    {assignQuestionsMutation.isPending
                      ? "Adding questions..."
                      : "Add selected questions"}
                  </button>
                </div>
              </>
            )}
          </section>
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
        ref={questionDialogRef}
        aria-labelledby="question-modal-title"
        onClose={() => setQuestionModalMode(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeQuestionModal();
          }
        }}
      >
        <form className="admin-create-form" onSubmit={handleSaveQuestion}>
          <div className="admin-modal-heading">
            <div>
              <p className="admin-eyebrow">
                {questionModalMode === "edit" ? "Edit content" : "New content"}
              </p>
              <h2 id="question-modal-title">
                {questionModalMode === "edit"
                  ? "Edit question"
                  : "Create question"}
              </h2>
            </div>
            <button
              className="admin-modal-close"
              type="button"
              aria-label="Close dialog"
              disabled={activeQuestionMutation.isPending}
              onClick={closeQuestionModal}
            >
              ×
            </button>
          </div>

          <label className="admin-form-field" htmlFor="question-text">
            <span>Question <span aria-hidden="true">*</span></span>
            <textarea
              id="question-text"
              autoFocus
              required
              minLength={3}
              rows={3}
              value={questionText}
              onChange={(event) => setQuestionText(event.target.value)}
              aria-invalid={Boolean(questionTextError)}
              aria-describedby={
                questionTextError ? "question-form-error" : undefined
              }
            />
          </label>

          <fieldset className="admin-question-options-field">
            <legend>Answer options <span aria-hidden="true">*</span></legend>
            {questionOptions.map((option, index) => (
              <div className="admin-question-option-editor" key={index}>
                <label
                  className="admin-form-field"
                  htmlFor={`question-option-${index}`}
                >
                  <span>Option {index + 1}</span>
                  <input
                    id={`question-option-${index}`}
                    required
                    value={option}
                    onChange={(event) => {
                      const updatedOptions = [...questionOptions];
                      updatedOptions[index] = event.target.value;
                      setQuestionOptions(updatedOptions);
                    }}
                  />
                </label>
                {questionOptions.length > 3 && (
                  <button
                    className="admin-remove-option"
                    type="button"
                    aria-label={`Remove option ${index + 1}`}
                    onClick={() => {
                      setQuestionOptions(
                        questionOptions.filter(
                          (_currentOption, optionIndex) =>
                            optionIndex !== index,
                        ),
                      );
                      if (correctAnswer === index) {
                        setCorrectAnswer(0);
                      } else if (correctAnswer > index) {
                        setCorrectAnswer(correctAnswer - 1);
                      }
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {questionOptions.length < 5 && (
              <button
                className="admin-secondary-button admin-add-option"
                type="button"
                onClick={() => setQuestionOptions([...questionOptions, ""])}
              >
                Add option
              </button>
            )}
          </fieldset>

          <label className="admin-form-field" htmlFor="question-correct-answer">
            <span>Correct answer <span aria-hidden="true">*</span></span>
            <select
              id="question-correct-answer"
              required
              value={correctAnswer}
              onChange={(event) =>
                setCorrectAnswer(Number(event.target.value))
              }
            >
              {questionOptions.map((_option, index) => (
                <option key={index} value={index}>
                  Option {index + 1}
                </option>
              ))}
            </select>
          </label>

          {questionTextError && (
            <p className="admin-form-error" id="question-form-error" role="alert">
              {questionTextError}
            </p>
          )}
          {activeQuestionMutation.isError && (
            <p className="admin-form-error" role="alert">
              {activeQuestionMutation.error.message}
            </p>
          )}

          <div className="admin-modal-actions">
            <button
              className="admin-secondary-button"
              type="button"
              disabled={activeQuestionMutation.isPending}
              onClick={closeQuestionModal}
            >
              Cancel
            </button>
            <button
              className="admin-primary-button"
              type="submit"
              disabled={activeQuestionMutation.isPending}
            >
              {activeQuestionMutation.isPending
                ? questionModalMode === "edit"
                  ? "Saving..."
                  : "Creating..."
                : questionModalMode === "edit"
                  ? "Save Changes"
                  : "Create Question"}
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        className="admin-create-dialog"
        ref={deleteQuestionDialogRef}
        aria-labelledby="delete-question-title"
        onCancel={(event) => {
          if (deleteQuestionMutation.isPending) {
            event.preventDefault();
          }
        }}
        onClose={() => setQuestionToDelete(null)}
        onClick={(event) => {
          if (
            event.target === event.currentTarget &&
            !deleteQuestionMutation.isPending
          ) {
            setQuestionToDelete(null);
          }
        }}
      >
        <form
          className="admin-create-form admin-delete-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (questionToDelete) {
              deleteQuestionMutation.mutate(questionToDelete._id);
            }
          }}
        >
          <div className="admin-modal-heading">
            <div>
              <p className="admin-eyebrow">Remove content</p>
              <h2 id="delete-question-title">Delete question?</h2>
            </div>
            <button
              className="admin-modal-close"
              type="button"
              aria-label="Close dialog"
              disabled={deleteQuestionMutation.isPending}
              onClick={() => setQuestionToDelete(null)}
            >
              ×
            </button>
          </div>
          <p className="admin-delete-confirmation">
            Delete <strong>{questionToDelete?.text}</strong>? This removes it
            from any quizzes that use it; quizzes left without questions will
            become drafts. This action cannot be undone.
          </p>
          {deleteQuestionMutation.isError && (
            <p className="admin-form-error" role="alert">
              Could not delete question: {deleteQuestionMutation.error.message}
            </p>
          )}
          <div className="admin-modal-actions">
            <button
              className="admin-secondary-button"
              type="button"
              disabled={deleteQuestionMutation.isPending}
              onClick={() => setQuestionToDelete(null)}
            >
              Cancel
            </button>
            <button
              className="admin-danger-button"
              type="submit"
              disabled={deleteQuestionMutation.isPending}
            >
              {deleteQuestionMutation.isPending
                ? "Deleting..."
                : "Delete question"}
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
