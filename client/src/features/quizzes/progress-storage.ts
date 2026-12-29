import type {
  QuizAnswerResult,
  QuizCompletionResult,
  QuizSession,
} from "./types.js";

export type QuizProgress = {
  quizSession: QuizSession;
  currentQuestionIndex: number;
  selectedOptions: Record<string, string>;
  submittedAnswers: Record<string, QuizAnswerResult>;
  completionResult: QuizCompletionResult | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) &&
    Object.values(value).every((item) => typeof item === "string");
}

function isAnswerRecord(
  value: unknown,
): value is Record<string, QuizAnswerResult> {
  return isRecord(value) &&
    Object.values(value).every((item) =>
      isRecord(item) &&
      typeof item.isCorrect === "boolean" &&
      typeof item.correctAnswer === "string"
    );
}

function isQuizProgress(value: unknown, quizId: string): value is QuizProgress {
  if (!isRecord(value) || !isRecord(value.quizSession)) {
    return false;
  }

  const session = value.quizSession;
  const questionCount = Array.isArray(session.questions)
    ? session.questions.length
    : -1;
  const currentQuestionIndex = value.currentQuestionIndex;
  const completionResult = value.completionResult;

  return isRecord(session.quiz) &&
    session.quiz._id === quizId &&
    typeof session.sessionId === "string" &&
    questionCount >= 0 &&
    typeof currentQuestionIndex === "number" &&
    Number.isInteger(currentQuestionIndex) &&
    currentQuestionIndex >= 0 &&
    (questionCount === 0 || currentQuestionIndex < questionCount) &&
    isStringRecord(value.selectedOptions) &&
    isAnswerRecord(value.submittedAnswers) &&
    (completionResult === null ||
      (isRecord(completionResult) &&
        typeof completionResult.score === "number" &&
        typeof completionResult.totalQuestions === "number" &&
        typeof completionResult.percentage === "number"));
}

function progressKey(quizId: string): string {
  return `quiz-progress:${quizId}`;
}

export function createQuizProgress(quizSession: QuizSession): QuizProgress {
  const selectedOptions = Object.fromEntries(
    quizSession.selectedOptions.map(({ questionId, selectedOption }) => [
      questionId,
      selectedOption,
    ]),
  );
  const submittedAnswers = Object.fromEntries(
    quizSession.answers.map((answer) => [
      answer.questionId,
      {
        isCorrect: answer.isCorrect,
        correctAnswer: answer.correctAnswer,
      },
    ]),
  );
  for (const answer of quizSession.answers) {
    selectedOptions[answer.questionId] = answer.selectedOption;
  }

  return {
    quizSession,
    currentQuestionIndex: quizSession.currentQuestionIndex,
    selectedOptions,
    submittedAnswers,
    completionResult: null,
  };
}

export function loadAnonymousQuizProgress(
  quizId: string,
): { progress: QuizProgress | null; warning: string | null } {
  const key = progressKey(quizId);

  try {
    const stored = sessionStorage.getItem(key);
    if (!stored) {
      return { progress: null, warning: null };
    }

    const parsed: unknown = JSON.parse(stored);
    if (isQuizProgress(parsed, quizId)) {
      return { progress: parsed, warning: null };
    }

    sessionStorage.removeItem(key);
    console.error("Discarding invalid saved quiz progress.");
    return {
      progress: null,
      warning: "Saved quiz progress could not be restored; a new attempt will start.",
    };
  } catch (error) {
    console.error("Unable to load quiz progress from this browser session.", error);
    return {
      progress: null,
      warning: "Quiz progress could not be read from this browser session.",
    };
  }
}

export function saveAnonymousQuizProgress(
  quizId: string,
  progress: QuizProgress,
): string | null {
  try {
    if (progress.completionResult) {
      sessionStorage.removeItem(progressKey(quizId));
    } else {
      sessionStorage.setItem(progressKey(quizId), JSON.stringify(progress));
    }
    return null;
  } catch (error) {
    console.error("Unable to save quiz progress to this browser session.", error);
    return "Quiz progress could not be saved in this browser session.";
  }
}
