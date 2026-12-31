import type { Request, Response } from "express";
import {
  questionIdValidator,
  type QuestionInput,
  type UpdateQuestionInput,
} from "../validators/question.validator.js";
import {
  createQuestion,
  deleteQuestion,
  getAllQuestions,
  updateQuestion,
} from "../services/question.service.js";

export const getAdminQuestions = async (_req: Request, res: Response) => {
  const questions = await getAllQuestions();
  res.status(200).json(questions);
};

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

export const putQuestion = async (
  req: Request<{ questionId: string }, {}, UpdateQuestionInput>,
  res: Response,
) => {
  const questionIdResult = questionIdValidator.safeParse(req.params.questionId);
  if (!questionIdResult.success) {
    res.status(400).json({ error: "Invalid question ID" });
    return;
  }

  const question = await updateQuestion(questionIdResult.data, req.body);
  if (!question) {
    res.status(404).json({ error: "Question not found" });
    return;
  }

  res.status(200).json({
    message: "Question updated successfully",
    question,
  });
};

export const deleteQuestionById = async (
  req: Request<{ questionId: string }>,
  res: Response,
) => {
  const questionIdResult = questionIdValidator.safeParse(req.params.questionId);
  if (!questionIdResult.success) {
    res.status(400).json({ error: "Invalid question ID" });
    return;
  }

  const question = await deleteQuestion(questionIdResult.data);
  if (!question) {
    res.status(404).json({ error: "Question not found" });
    return;
  }

  res.status(200).json({ message: "Question deleted successfully" });
};
