import { Types } from "mongoose";
import { QuizModel } from "../models/quiz.model.js";

const PLACEHOLDER_CREATED_BY = new Types.ObjectId("000000000000000000000001");

const createQuiz = async (title: string, description: string | undefined) => {
  const quiz = new QuizModel({
    title,
    description,
    createdBy: PLACEHOLDER_CREATED_BY,
    isPublished: false,
  });
  // Temporary placeholder creator skips the admin lookup until authentication is wired.
  quiz.$locals.skipAdminCheck = true;
  await quiz.save();
  return quiz;
};

const getPublishedQuizzes = async () => {
  const quizzes = await QuizModel.find({ isPublished: true }).exec();
  return quizzes;
};

const getQuizById = async (quizId: string) => {
  const quiz = await QuizModel.findById(quizId).exec();
  return quiz;
};

const updateQuiz = async (
  quizId: string,
  input: { title: string; description?: string },
) => {
  const quiz = await QuizModel.findById(quizId).exec();
  if (!quiz) {
    return null;
  }

  quiz.title = input.title;
  quiz.description = input.description;
  await quiz.save();

  return quiz;
};

const deleteQuiz = async (quizId: string) => QuizModel.findByIdAndDelete(quizId).exec();

const setQuizPublished = async (quizId: string, isPublished: boolean) => {
  const quiz = await QuizModel.findById(quizId).exec();
  if (!quiz) {
    return null;
  }

  quiz.isPublished = isPublished;
  await quiz.save();

  return quiz;
};

export {
  createQuiz,
  getPublishedQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  setQuizPublished,
};