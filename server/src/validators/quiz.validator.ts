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
export const quizAnswerValidator = z.object({
  sessionId: quizIdValidator,
  questionId: quizIdValidator,
  selectedOption: quizIdValidator,
});
export const quizSessionProgressValidator = z.object({
  currentQuestionIndex: z.number().int().nonnegative(),
  selectedOptions: z.array(z.object({
    questionId: quizIdValidator,
    selectedOption: quizIdValidator,
  })),
});
export type UpdateQuizInput = Quiz;
export type QuizPublicationInput = z.infer<typeof quizPublicationValidator>;
export type QuizAnswerInput = z.infer<typeof quizAnswerValidator>;
export type QuizSessionProgressInput = z.infer<typeof quizSessionProgressValidator>;

export default quizValidator;