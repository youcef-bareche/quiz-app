import { QuestionModel } from "../models/question.model.js";
import { QuizQuestionModel } from "../models/quiz-question.model.js";
import { QuizModel } from "../models/quiz.model.js";

export type CreateQuestionInput = {
  text: string;
  options: string[];
  correctAnswer: number;
};

export const getAllQuestions = async () =>
  QuestionModel.find({}).sort({ creationDate: -1 }).exec();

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

export const deleteQuestion = async (questionId: string) => {
  const question = await QuestionModel.findById(questionId).exec();
  if (!question) {
    return null;
  }

  const assignments = await QuizQuestionModel.find({ questionId }).exec();
  await QuizQuestionModel.deleteMany({ questionId }).exec();

  const quizIds = new Set(assignments.map(({ quizId }) => quizId.toString()));
  for (const quizId of quizIds) {
    const remainingAssignments = await QuizQuestionModel.find({ quizId })
      .sort({ order: 1 })
      .exec();
    for (const [order, assignment] of remainingAssignments.entries()) {
      if (assignment.order !== order) {
        assignment.order = order;
        await assignment.save();
      }
    }

    if (remainingAssignments.length === 0) {
      await QuizModel.updateOne({ _id: quizId }, { isPublished: false }).exec();
    }
  }

  await question.deleteOne();
  return question;
};
