import * as z from "zod";

const quizValidator = z.object({
  title: z.string().min(3),
  description: z.string().max(500).optional()
});

export type Quiz = z.infer<typeof quizValidator>;

export default quizValidator;