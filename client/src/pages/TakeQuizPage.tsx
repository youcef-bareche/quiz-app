import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  beginQuiz,
  completeQuizSession,
  resumeQuizSession,
  submitQuizAnswer,
  updateQuizSessionProgress,
} from "../api/quiz.api";
import { getAuthToken, getAuthUserId } from "../api/auth-session";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import {
  createQuizProgress,
  loadAnonymousQuizProgress,
  saveAnonymousQuizProgress,
  type QuizProgress,
} from "../features/quizzes/progress-storage";
import type {
  QuizAnswerResult,
  QuizCompletionResult,
  QuizSession,
} from "../features/quizzes/types";
import "./TakeQuizPage.css";

function TakeQuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const authToken = getAuthToken();
  const authUserId = getAuthUserId();
  const isAuthenticated = Boolean(authToken);
  const authScope = authToken ? authUserId ?? "authenticated" : "anonymous";
  const [progress, setProgress] = useState<QuizProgress | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [answerErrorQuestionId, setAnswerErrorQuestionId] = useState<string | null>(
    null,
  );
  const quizSessionQuery = useQuery<QuizSession>({
    queryKey: ["quiz-session", quizId, authScope],
    queryFn: async () => {
      if (!quizId) {
        throw new Error("Missing quiz ID");
      }

      if (!isAuthenticated) {
        const storedProgress = loadAnonymousQuizProgress(quizId).progress;
        if (storedProgress) {
          return storedProgress.quizSession;
        }
      }

      if (isAuthenticated) {
        const storedSessionId = localStorage.getItem("sessionId");
        if (storedSessionId) {
          try {
            const resumedSession = await resumeQuizSession(storedSessionId);
            if (resumedSession.quiz._id === quizId) {
              return resumedSession;
            }
          } catch {
            // Fall through to begin a new session for missing or invalid IDs.
          }
          localStorage.removeItem("sessionId");
        }
      }

      return beginQuiz(quizId);
    },
    enabled: Boolean(quizId),
    staleTime: 0,
    gcTime: 0,
  });
  const saveProgressMutation = useMutation({
    mutationFn: ({
      sessionId,
      currentQuestionIndex,
      selectedOptions,
    }: {
      sessionId: string;
      currentQuestionIndex: number;
      selectedOptions: { questionId: string; selectedOption: string }[];
    }) =>
      updateQuizSessionProgress(sessionId, {
        currentQuestionIndex,
        selectedOptions,
      }),
  });
  const submitAnswerMutation = useMutation({
    mutationFn: ({
      quizId,
      sessionId,
      questionId,
      selectedOption,
    }: {
      quizId: string;
      sessionId: string;
      questionId: string;
      selectedOption: string;
    }) =>
      submitQuizAnswer(quizId, { sessionId, questionId, selectedOption }),
  });
  const completeQuizMutation = useMutation({
    mutationFn: completeQuizSession,
  });

  useEffect(() => {
    if (!quizId || isAuthenticated) {
      setProgress(null);
      setStorageWarning(null);
      return;
    }

    const restored = loadAnonymousQuizProgress(quizId);
    setProgress(restored.progress);
    setStorageWarning(restored.warning);
  }, [quizId, isAuthenticated]);

  useEffect(() => {
    const quizSession = quizSessionQuery.data;
    if (!quizId || !quizSession) {
      return;
    }

    setProgress((current) => {
      if (current?.quizSession.sessionId === quizSession.sessionId) {
        return current;
      }

      if (!isAuthenticated) {
        const storedProgress = loadAnonymousQuizProgress(quizId).progress;
        if (storedProgress?.quizSession.sessionId === quizSession.sessionId) {
          return storedProgress;
        }
      }

      return createQuizProgress(quizSession);
    });
  }, [quizId, quizSessionQuery.data, isAuthenticated]);

  const activeProgress =
    progress?.quizSession.quiz._id === quizId ? progress : null;

  useEffect(() => {
    if (!quizId || isAuthenticated || !activeProgress) {
      return;
    }

    setStorageWarning(saveAnonymousQuizProgress(quizId, activeProgress));
  }, [quizId, isAuthenticated, activeProgress]);

  const updateProgress = (nextProgress: QuizProgress) => {
    setProgress(nextProgress);
    if (isAuthenticated) {
      saveProgressMutation.mutate({
        sessionId: nextProgress.quizSession.sessionId,
        currentQuestionIndex: nextProgress.currentQuestionIndex,
        selectedOptions: Object.entries(nextProgress.selectedOptions).map(
          ([questionId, selectedOption]) => ({ questionId, selectedOption }),
        ),
      });
    } else if (quizId) {
      setStorageWarning(saveAnonymousQuizProgress(quizId, nextProgress));
    }
  };

  if (quizSessionQuery.isPending) {
    return (
      <div className="quiz-page">
        <header className="home-header">
          <Link className="home-brand" to="/" aria-label="Quiz App home">
            <span className="brand-mark">Q</span>
            <span>Quiz App</span>
          </Link>
          <AdminWorkspaceLink />
        </header>
        <main className="quiz-loading" aria-label="Loading quiz">
          <div />
          <div />
          <div />
        </main>
      </div>
    );
  }

  if (quizSessionQuery.isError) {
    return (
      <div className="quiz-page">
        <header className="home-header">
          <Link className="home-brand" to="/" aria-label="Quiz App home">
            <span className="brand-mark">Q</span>
            <span>Quiz App</span>
          </Link>
          <AdminWorkspaceLink />
        </header>
        <main className="quiz-state" role="alert">
          <span>Quiz unavailable</span>
          <h1>Something went wrong.</h1>
          <p>{quizSessionQuery.error.message}</p>
          <Link to="/">← Back to quizzes</Link>
        </main>
      </div>
    );
  }

  if (!quizSessionQuery.data || !activeProgress) {
    return (
      <div className="quiz-page">
        <header className="home-header">
          <Link className="home-brand" to="/" aria-label="Quiz App home">
            <span className="brand-mark">Q</span>
            <span>Quiz App</span>
          </Link>
          <AdminWorkspaceLink />
        </header>
        <main className="quiz-loading" aria-label="Restoring quiz progress">
          <div />
          <div />
          <div />
        </main>
      </div>
    );
  }

  const quizSession = activeProgress.quizSession;
  const { questions } = quizSession;

  if (activeProgress.completionResult) {
    const result = activeProgress.completionResult;
    return (
      <div className="quiz-page">
        <header className="home-header">
          <Link className="home-brand" to="/" aria-label="Quiz App home">
            <span className="brand-mark">Q</span>
            <span>Quiz App</span>
          </Link>
          <nav className="account-actions" aria-label="Account">
            <Link className="login-link" to="/">
              All quizzes
              <span aria-hidden="true">↗</span>
            </Link>
            <AdminWorkspaceLink />
          </nav>
        </header>
        <main className="quiz-result">
          <div className="quiz-result-heading">
            <span>Final result</span>
            <span>{quizSession.quiz.title}</span>
          </div>
          <div className="quiz-result-score">
            <h1>{result.percentage}<span>%</span></h1>
            <div>
              <span>Score</span>
              <strong>{result.score} / {result.totalQuestions}</strong>
            </div>
          </div>
          <Link className="quiz-result-link" to="/">
            <span>Try another quiz</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </main>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="quiz-page">
        <header className="home-header">
          <Link className="home-brand" to="/" aria-label="Quiz App home">
            <span className="brand-mark">Q</span>
            <span>Quiz App</span>
          </Link>
          <AdminWorkspaceLink />
        </header>
        <main className="quiz-state">
          <span>{quizSession.quiz.title}</span>
          <h1>This quiz has no questions.</h1>
          <p>{quizSession.quiz.description}</p>
          <Link to="/">← Back to quizzes</Link>
        </main>
      </div>
    );
  }

  const currentQuestion = questions[activeProgress.currentQuestionIndex];
  const selectedOption = activeProgress.selectedOptions[currentQuestion._id];
  const submittedAnswer = activeProgress.submittedAnswers[currentQuestion._id];
  const allQuestionsSubmitted = questions.every(
    (question) => activeProgress.submittedAnswers[question._id] !== undefined,
  );
  const correctOption = submittedAnswer
    ? currentQuestion.options.find(
        (option) => option._id === submittedAnswer.correctAnswer,
      )
    : undefined;
  const isSavingProgress = saveProgressMutation.isPending;
  const isInteractionPending =
    isSavingProgress || submitAnswerMutation.isPending;

  const handleSelectOption = (optionId: string) => {
    updateProgress({
      ...activeProgress,
      selectedOptions: {
        ...activeProgress.selectedOptions,
        [currentQuestion._id]: optionId,
      },
    });
  };

  const handleSubmitAnswer = () => {
    if (!quizId || !selectedOption || submittedAnswer || isInteractionPending) {
      return;
    }

    setAnswerErrorQuestionId(null);
    submitAnswerMutation.mutate(
      {
        quizId,
        sessionId: quizSession.sessionId,
        questionId: currentQuestion._id,
        selectedOption,
      },
      {
        onSuccess: (result: QuizAnswerResult) => {
          const nextProgress = {
            ...activeProgress,
            submittedAnswers: {
              ...activeProgress.submittedAnswers,
              [currentQuestion._id]: result,
            },
          };
          setProgress(nextProgress);
          if (!isAuthenticated) {
            setStorageWarning(
              saveAnonymousQuizProgress(quizId, nextProgress),
            );
          }
        },
        onError: () => setAnswerErrorQuestionId(currentQuestion._id),
      },
    );
  };

  const handleCompleteQuiz = () => {
    completeQuizMutation.mutate(quizSession.sessionId, {
      onSuccess: (result: QuizCompletionResult) => {
        localStorage.removeItem("sessionId");
        const nextProgress = {
          ...activeProgress,
          completionResult: result,
        };
        setProgress(nextProgress);
        if (!isAuthenticated && quizId) {
          setStorageWarning(saveAnonymousQuizProgress(quizId, nextProgress));
        }
      },
    });
  };

  const goToQuestion = (index: number) => {
    if (
      index < 0 ||
      index >= questions.length ||
      (index > activeProgress.currentQuestionIndex &&
        !activeProgress.submittedAnswers[currentQuestion._id])
    ) {
      return;
    }

    updateProgress({
      ...activeProgress,
      currentQuestionIndex: index,
    });
  };

  return (
    <div className="quiz-page">
      <header className="home-header quiz-header">
        <Link className="home-brand" to="/" aria-label="Quiz App home">
          <span className="brand-mark">Q</span>
          <span>Quiz App</span>
        </Link>
        <span className="quiz-header-title">{quizSession.quiz.title}</span>
        <AdminWorkspaceLink />
      </header>

      <main className="quiz-main">
        <section className="quiz-progress-section" aria-label="Quiz progress">
          <div className="quiz-progress-meta">
            <span>
              Question {String(activeProgress.currentQuestionIndex + 1).padStart(2, "0")}
            </span>
            <span>{String(questions.length).padStart(2, "0")} total</span>
          </div>
          <div
            className="quiz-progress-track"
            role="progressbar"
            aria-label="Quiz completion progress"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={Object.keys(activeProgress.submittedAnswers).length}
          >
            {questions.map((question, index) => (
              <span
                key={question._id}
                className={[
                  "quiz-progress-step",
                  index === activeProgress.currentQuestionIndex ? "is-current" : "",
                  activeProgress.submittedAnswers[question._id] ? "is-answered" : "",
                ].filter(Boolean).join(" ")}
                aria-label={`Go to question ${index + 1}`}
              >
                {index + 1}
              </span>
            ))}
          </div>
        </section>

        <section
          className="quiz-question"
          aria-label={`Question ${activeProgress.currentQuestionIndex + 1}`}
        >
          <div className="quiz-question-number" aria-hidden="true">
            {String(activeProgress.currentQuestionIndex + 1).padStart(2, "0")}
          </div>
          <h1>{currentQuestion.text}</h1>

          <fieldset
            className="quiz-options"
            disabled={Boolean(submittedAnswer) || isInteractionPending}
          >
            <legend>Select an answer</legend>
            {currentQuestion.options.map((option, index) => {
              const isSelected = selectedOption === option._id;
              const isCorrectAnswer =
                Boolean(submittedAnswer) && submittedAnswer.correctAnswer === option._id;
              const isIncorrectSelection =
                Boolean(submittedAnswer) &&
                isSelected &&
                !submittedAnswer.isCorrect;

              return (
                <label
                  key={option._id}
                  className={[
                    "quiz-option",
                    isSelected ? "is-selected" : "",
                    isCorrectAnswer ? "is-correct" : "",
                    isIncorrectSelection ? "is-incorrect" : "",
                  ].filter(Boolean).join(" ")}
                >
                  <input
                    type="radio"
                    name={`question-${currentQuestion._id}`}
                    value={option._id}
                    checked={isSelected}
                    onChange={() => handleSelectOption(option._id)}
                  />
                  <span className="quiz-option-letter">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="quiz-option-text">{option.text}</span>
                  <span className="quiz-option-mark" aria-hidden="true">
                    {isCorrectAnswer ? "✓" : isIncorrectSelection ? "×" : "↗"}
                  </span>
                </label>
              );
            })}
          </fieldset>
        </section>

        <section className="quiz-actions" aria-label="Answer actions">
          {submittedAnswer ? (
            <div
              className={`quiz-answer-status ${submittedAnswer.isCorrect ? "is-correct" : "is-incorrect"}`}
              role="status"
            >
              <span>{submittedAnswer.isCorrect ? "Correct" : "Not quite"}</span>
              {!submittedAnswer.isCorrect && (
                <p>Correct answer: {correctOption?.text ?? "unavailable"}</p>
              )}
            </div>
          ) : (
            <button
              className="quiz-submit-button"
              type="button"
              onClick={handleSubmitAnswer}
              disabled={!selectedOption || isInteractionPending}
            >
              <span>{submitAnswerMutation.isPending ? "Submitting..." : "Submit answer"}</span>
              <span aria-hidden="true">↗</span>
            </button>
          )}

          {submitAnswerMutation.isError &&
            answerErrorQuestionId === currentQuestion._id && (
              <p className="quiz-alert" role="alert">
                {submitAnswerMutation.error.message}
              </p>
            )}
          {storageWarning && <p className="quiz-alert" role="alert">{storageWarning}</p>}
          {saveProgressMutation.isError && (
            <p className="quiz-alert" role="alert">
              Progress was not saved: {saveProgressMutation.error.message}
            </p>
          )}

          <nav className="quiz-navigation" aria-label="Question navigation">
            <button
              type="button"
              onClick={() => goToQuestion(activeProgress.currentQuestionIndex - 1)}
              disabled={activeProgress.currentQuestionIndex === 0 || isInteractionPending}
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={() => goToQuestion(activeProgress.currentQuestionIndex + 1)}
              disabled={
                !submittedAnswer ||
                activeProgress.currentQuestionIndex === questions.length - 1 ||
                isInteractionPending
              }
            >
              Next →
            </button>
          </nav>

          {allQuestionsSubmitted && (
            <button
              className="quiz-complete-button"
              type="button"
              onClick={handleCompleteQuiz}
              disabled={completeQuizMutation.isPending}
            >
              <span>{completeQuizMutation.isPending ? "Completing..." : "Complete quiz"}</span>
              <span aria-hidden="true">↗</span>
            </button>
          )}
          {completeQuizMutation.isError && (
            <p className="quiz-alert" role="alert">
              {completeQuizMutation.error.message}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

export default TakeQuizPage;
