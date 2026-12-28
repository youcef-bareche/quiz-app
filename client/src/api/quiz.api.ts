import type { Quiz, QuizSession } from "../features/quizzes/types.js";
import apiFetch from "./client.js";

export const getQuizzes = async (): Promise<Quiz[]> => {
  return apiFetch<Quiz[]>("/quizzes");
};

export const getQuizById = async (quizId: string): Promise<Quiz> => {
  return apiFetch<Quiz>(`/quizzes/${quizId}`);
};

export const beginQuiz = async (quizId: string): Promise<QuizSession> => {
  return apiFetch<QuizSession>(`/quizzes/${quizId}/begin`, {
    method: "POST",
  });
};