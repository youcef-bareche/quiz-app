import type { Request, Response } from "express";
import type { QuestionInput } from "../validators/question.validator.js";
import { createQuestion } from "../services/question.service.js";

export const postQuestion = async (
  req: Request<{}, {}, QuestionInput>,
  res: Response,
) => {
  const question = await createQuestion(req.body);

  res.status(201).json({
    message: "Question created successfully",
    question,
  });
};
