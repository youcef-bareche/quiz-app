import * as z from "zod";

export const quizQuestionAssignmentValidator = z.object({
  questionId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  order: z.number().int().nonnegative(),
});

export type QuizQuestionAssignmentInput = z.infer<
  typeof quizQuestionAssignmentValidator
>;
