import { Types } from "mongoose";
import { QuestionModel } from "../models/question.model.js";
import { QuizQuestionModel } from "../models/quiz-question.model.js";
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

const assignQuestionToQuiz = async (
  quizId: string,
  questionId: string,
  order: number,
) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }
  if (!(await QuestionModel.exists({ _id: questionId }))) {
    return { status: "question-not-found" as const };
  }
  if (await QuizQuestionModel.findOne({ quizId, questionId }).exec()) {
    return { status: "already-assigned" as const };
  }

  const assignmentsToShift = await QuizQuestionModel.find({
    quizId,
    order: { $gte: order },
  })
    .sort({ order: -1 })
    .exec();

  for (const assignment of assignmentsToShift) {
    assignment.order += 1;
    await assignment.save();
  }

  const quizQuestion = new QuizQuestionModel({ quizId, questionId, order });
  await quizQuestion.save();

  return { status: "assigned" as const, quizQuestion };
};

const removeQuestionFromQuiz = async (quizId: string, questionId: string) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }

  const quizQuestion = await QuizQuestionModel.findOneAndDelete({
    quizId,
    questionId,
  }).exec();

  if (!quizQuestion) {
    return { status: "assignment-not-found" as const };
  }

  const assignmentsToShift = await QuizQuestionModel.find({
    quizId,
    order: { $gt: quizQuestion.order },
  })
    .sort({ order: 1 })
    .exec();

  for (const assignment of assignmentsToShift) {
    assignment.order -= 1;
    await assignment.save();
  }

  return { status: "removed" as const };
};

export {
  createQuiz,
  getPublishedQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  setQuizPublished,
  assignQuestionToQuiz,
  removeQuestionFromQuiz,
};