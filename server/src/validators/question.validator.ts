import * as z from "zod";

export const questionValidator = z.object({
  text: z.string().trim().min(3),
  options: z.array(z.string().trim().min(1)).min(3).max(5),
  correctAnswer: z.number().int().nonnegative(),
}).superRefine((question, ctx) => {
  if (question.correctAnswer >= question.options.length) {
    ctx.addIssue({
      code: "custom",
      path: ["correctAnswer"],
      message: "The correct answer must reference one of the question options.",
    });
  }
});

export type QuestionInput = z.infer<typeof questionValidator>;
export const updateQuestionValidator = questionValidator;
export const questionIdValidator = z.string().regex(/^[0-9a-fA-F]{24}$/);
export type UpdateQuestionInput = QuestionInput;

export default questionValidator;
