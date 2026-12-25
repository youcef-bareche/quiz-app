import type { Request, Response } from "express";
import type { Quiz } from "../validators/quiz.validator.js";
import { createQuiz, getPublishedQuizzes, getQuizById } from "../services/quiz.service.js";

export const postQuiz = async (req: Request<{}, {}, Quiz>, res: Response) => {
  const { title, description } = req.body;
  const quiz = await createQuiz(title, description);

  res.status(201).json({
    message: "Quiz created successfully",
    quiz,
  });
};

export const getQuizzes = async (req: Request, res: Response) => {
  const quizzes = await getPublishedQuizzes();
  res.status(200).json(quizzes);
}

export const getQuiz = async (req: Request<{ quizId: string }>, res: Response) => {
  const { quizId } = req.params;
  const quiz = await getQuizById(quizId);

  if (!quiz) {
    return res.status(404).json({ message: "Quiz not found" });
  }

  res.status(200).json(quiz);
}