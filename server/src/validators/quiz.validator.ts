import * as z from "zod";

const quizValidator = z.object({
  title: z.string().min(3),
  description: z.string().max(500).optional()
});

export type Quiz = z.infer<typeof quizValidator>;
export const updateQuizValidator = quizValidator;
export const quizPublicationValidator = z.object({
  isPublished: z.boolean(),
});
export const quizIdValidator = z.string().regex(/^[0-9a-fA-F]{24}$/);
export type UpdateQuizInput = Quiz;
export type QuizPublicationInput = z.infer<typeof quizPublicationValidator>;

export default quizValidator;