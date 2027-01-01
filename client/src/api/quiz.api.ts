import type {
  Quiz,
  QuizAnswerResult,
  QuizCompletionResult,
  QuizDetails,
  Question,
  QuizSession,
  QuizAttemptSummary,
  SubmitQuizAnswerInput,
  UpdateQuizSessionProgressInput,
} from "../features/quizzes/types.js";
import apiFetch from "./client.js";

export const getQuizzes = async (): Promise<Quiz[]> => {
  return apiFetch<Quiz[]>("/quizzes");
};

export const getAdminQuizzes = async (): Promise<Quiz[]> => {
  return apiFetch<Quiz[]>("/quizzes/admin");
};

export const createQuiz = async (input: {
  title: string;
  description?: string;
}): Promise<Quiz> => {
  const result = await apiFetch<{ quiz: Quiz }>("/quizzes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.quiz;
};

export const updateQuiz = async (
  quizId: string,
  input: { title: string; description?: string },
): Promise<Quiz> => {
  const result = await apiFetch<{ quiz: Quiz }>(`/quizzes/${quizId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return result.quiz;
};

export const updateQuizPublication = async (
  quizId: string,
  isPublished: boolean,
): Promise<Quiz> => {
  const result = await apiFetch<{ quiz: Quiz }>(
    `/quizzes/${quizId}/publication`,
    {
      method: "PATCH",
      body: JSON.stringify({ isPublished }),
    },
  );
  return result.quiz;
};

export const deleteQuiz = async (quizId: string): Promise<void> => {
  await apiFetch<{ message: string }>(`/quizzes/${quizId}`, {
    method: "DELETE",
  });
};

export const getQuizQuestions = async (
  quizId: string,
): Promise<Question[]> => apiFetch<Question[]>(`/quizzes/${quizId}/questions`);

export const assignQuestionsToQuiz = async (
  quizId: string,
  questionIds: string[],
): Promise<void> => {
  await apiFetch<{ message: string }>(`/quizzes/${quizId}/questions/batch`, {
    method: "POST",
    body: JSON.stringify({ questionIds }),
  });
};

export const removeQuestionFromQuiz = async (
  quizId: string,
  questionId: string,
): Promise<void> => {
  await apiFetch<{ message: string }>(
    `/quizzes/${quizId}/questions/${questionId}`,
    { method: "DELETE" },
  );
};

export const reorderQuizQuestion = async (
  quizId: string,
  questionId: string,
  order: number,
): Promise<void> => {
  await apiFetch<{ message: string }>(
    `/quizzes/${quizId}/questions/${questionId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ order }),
    },
  );
};

export const getMyAttempts = async (): Promise<QuizAttemptSummary[]> => {
  return apiFetch<QuizAttemptSummary[]>("/attempts/me");
};

export const getQuizById = async (quizId: string): Promise<QuizDetails> => {
  return apiFetch<QuizDetails>(`/quizzes/${quizId}`);
};

export const beginQuiz = async (quizId: string): Promise<QuizSession> => {
  const session = await apiFetch<QuizSession>(`/quizzes/${quizId}/begin`, {
    method: "POST",
  });
  localStorage.setItem("sessionId", session.sessionId);
  return session;
};

export const resumeQuizSession = async (
  sessionId: string,
): Promise<QuizSession> => {
  return apiFetch<QuizSession>(`/quiz-sessions/${sessionId}`);
};

export const submitQuizAnswer = async (
  quizId: string,
  answer: SubmitQuizAnswerInput,
): Promise<QuizAnswerResult> => {
  return apiFetch<QuizAnswerResult>(`/quizzes/${quizId}/answer`, {
    method: "POST",
    body: JSON.stringify(answer),
  });
};

export const completeQuizSession = async (
  sessionId: string,
): Promise<QuizCompletionResult> => {
  return apiFetch<QuizCompletionResult>(`/quiz-sessions/${sessionId}/complete`, {
    method: "POST",
  });
};

export const updateQuizSessionProgress = async (
  sessionId: string,
  progress: UpdateQuizSessionProgressInput,
): Promise<void> => {
  return apiFetch<void>(`/quiz-sessions/${sessionId}/progress`, {
    method: "PATCH",
    body: JSON.stringify(progress),
  });
};