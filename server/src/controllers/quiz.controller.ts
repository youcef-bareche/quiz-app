import type { Request, Response } from "express";
import type { Quiz } from "../validators/quiz.validator.js";
import { createQuiz } from "../services/quiz.service.js";

export const postQuiz = async (req: Request<{}, {}, Quiz>, res: Response) => {
  const { title, description } = req.body;
  const quiz = await createQuiz(title, description);

  res.status(201).json({
    message: "Quiz created successfully",
    quiz,
  });
};