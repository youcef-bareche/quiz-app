import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  beginQuiz,
  completeQuizSession,
  resumeQuizSession,
  submitQuizAnswer,
  updateQuizSessionProgress,
} from "../api/quiz.api";
import { getAuthToken, getAuthUserId } from "../api/auth-session";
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
    return <p>Loading quiz details...</p>;
  }

  if (quizSessionQuery.isError) {
    return <p role="alert">Error: {quizSessionQuery.error.message}</p>;
  }

  if (!quizSessionQuery.data || !activeProgress) {
    return <p>Restoring quiz progress...</p>;
  }

  const quizSession = activeProgress.quizSession;
  const { questions } = quizSession;

  if (activeProgress.completionResult) {
    const result = activeProgress.completionResult;
    return (
      <main>
        <h1>{quizSession.quiz.title}</h1>
        <h2>Quiz complete</h2>
        <p>
          Score: {result.score} of {result.totalQuestions}
        </p>
        <p>Result: {result.percentage}%</p>
      </main>
    );
  }

  if (questions.length === 0) {
    return (
      <main>
        <h1>{quizSession.quiz.title}</h1>
        <p>{quizSession.quiz.description}</p>
        <p>This quiz has no questions.</p>
      </main>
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
    updateProgress({
      ...activeProgress,
      currentQuestionIndex: index,
    });
  };

  return (
    <main>
      <h1>{quizSession.quiz.title}</h1>
      <p>{quizSession.quiz.description}</p>
      <p>
        Question {activeProgress.currentQuestionIndex + 1} of {questions.length}
      </p>
      <progress
        value={Object.keys(activeProgress.submittedAnswers).length}
        max={questions.length}
        aria-label="Quiz completion progress"
      />
      <section aria-label={`Question ${activeProgress.currentQuestionIndex + 1}`}>
        <h2>{currentQuestion.text}</h2>
        <fieldset
          disabled={Boolean(submittedAnswer) || isInteractionPending}
        >
          <legend>Select an answer</legend>
          {currentQuestion.options.map((option) => (
            <label key={option._id}>
              <input
                type="radio"
                name={`question-${currentQuestion._id}`}
                value={option._id}
                checked={selectedOption === option._id}
                onChange={() => handleSelectOption(option._id)}
              />
              {option.text}
            </label>
          ))}
        </fieldset>
      </section>
      {submittedAnswer ? (
        <p role="status">
          {submittedAnswer.isCorrect
            ? "Correct!"
            : `Incorrect. Correct answer: ${correctOption?.text ?? "unavailable"}`}
        </p>
      ) : (
        <button
          type="button"
          onClick={handleSubmitAnswer}
          disabled={!selectedOption || isInteractionPending}
        >
          {submitAnswerMutation.isPending ? "Submitting..." : "Submit answer"}
        </button>
      )}
      {submitAnswerMutation.isError &&
        answerErrorQuestionId === currentQuestion._id && (
          <p role="alert">Error: {submitAnswerMutation.error.message}</p>
        )}
      {storageWarning && <p role="alert">{storageWarning}</p>}
      {saveProgressMutation.isError && (
        <p role="alert">
          Progress was not saved to your account:{" "}
          {saveProgressMutation.error.message}
        </p>
      )}
      <nav aria-label="Question navigation">
        <button
          type="button"
          onClick={() => goToQuestion(activeProgress.currentQuestionIndex - 1)}
          disabled={activeProgress.currentQuestionIndex === 0 || isInteractionPending}
        >
          Previous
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
          Next
        </button>
      </nav>
      {allQuestionsSubmitted && (
        <section>
          <button
            type="button"
            onClick={handleCompleteQuiz}
            disabled={completeQuizMutation.isPending}
          >
            {completeQuizMutation.isPending ? "Completing quiz..." : "Complete quiz"}
          </button>
          {completeQuizMutation.isError && (
            <p role="alert">Error: {completeQuizMutation.error.message}</p>
          )}
        </section>
      )}
    </main>
  );
}

export default TakeQuizPage;
