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
