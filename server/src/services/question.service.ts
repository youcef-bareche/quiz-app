import { QuestionModel } from "../models/question.model.js";

export type CreateQuestionInput = {
  text: string;
  options: string[];
  correctAnswer: number;
};

export const createQuestion = async (input: CreateQuestionInput) => {
  const question = new QuestionModel({
    text: input.text,
    options: input.options.map((text) => ({ text })),
  });
  question.correctAnswer = question.options[input.correctAnswer]._id;
  await question.save();

  return question;
};

export const updateQuestion = async (
  questionId: string,
  input: CreateQuestionInput,
) => {
  const question = await QuestionModel.findById(questionId);
  if (!question) {
    return null;
  }

  question.text = input.text;
  question.set("options", input.options.map((text) => ({ text })));
  question.correctAnswer = question.options[input.correctAnswer]._id;
  await question.save();

  return question;
};

export const deleteQuestion = async (questionId: string) =>
  QuestionModel.findByIdAndDelete(questionId);
