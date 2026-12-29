import type {
  Quiz,
  QuizAnswerResult,
  QuizCompletionResult,
  QuizDetails,
  QuizSession,
  SubmitQuizAnswerInput,
} from "../features/quizzes/types.js";
import apiFetch from "./client.js";

export const getQuizzes = async (): Promise<Quiz[]> => {
  return apiFetch<Quiz[]>("/quizzes");
};

export const getQuizById = async (quizId: string): Promise<QuizDetails> => {
  return apiFetch<QuizDetails>(`/quizzes/${quizId}`);
};

export const beginQuiz = async (quizId: string): Promise<QuizSession> => {
  return apiFetch<QuizSession>(`/quizzes/${quizId}/begin`, {
    method: "POST",
  });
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