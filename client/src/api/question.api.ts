import type { AdminQuestion } from "../features/quizzes/types.js";
import apiFetch from "./client.js";

export type QuestionInput = {
  text: string;
  options: string[];
  correctAnswer: number;
};

export const getAdminQuestions = async (): Promise<AdminQuestion[]> =>
  apiFetch<AdminQuestion[]>("/questions");

export const createQuestion = async (
  input: QuestionInput,
): Promise<AdminQuestion> => {
  const result = await apiFetch<{ question: AdminQuestion }>("/questions", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.question;
};

export const updateQuestion = async (
  questionId: string,
  input: QuestionInput,
): Promise<AdminQuestion> => {
  const result = await apiFetch<{ question: AdminQuestion }>(
    `/questions/${questionId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
  return result.question;
};

export const deleteQuestion = async (questionId: string): Promise<void> => {
  await apiFetch<{ message: string }>(`/questions/${questionId}`, {
    method: "DELETE",
  });
};
