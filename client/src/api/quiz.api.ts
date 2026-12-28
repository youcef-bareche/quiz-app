import apiFetch from "./client.js";

export const getQuizzes = async (): Promise<Quiz[]> => {
  return apiFetch<Quiz[]>("/quizzes");
};