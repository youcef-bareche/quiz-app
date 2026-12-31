import * as z from "zod";

export const quizQuestionAssignmentValidator = z.object({
  questionId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  order: z.number().int().nonnegative(),
});

export const quizQuestionsBatchAssignmentValidator = z.object({
  questionIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
    .min(1)
    .refine(
      (questionIds) =>
        new Set(questionIds.map((questionId) => questionId.toLowerCase())).size
        === questionIds.length,
      { message: "Question IDs must be unique." },
    ),
});

export const quizQuestionOrderValidator = z.object({
  order: z.number().int().nonnegative(),
});

export type QuizQuestionAssignmentInput = z.infer<
  typeof quizQuestionAssignmentValidator
>;
export type QuizQuestionsBatchAssignmentInput = z.infer<
  typeof quizQuestionsBatchAssignmentValidator
>;
export type QuizQuestionOrderInput = z.infer<
  typeof quizQuestionOrderValidator
>;
