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
  if (!quiz) {
    return null;
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  const questionIds = assignments.map(({ questionId }) => questionId);
  const questions = questionIds.length > 0
    ? await QuestionModel.find()
        .where("_id")
        .in(questionIds)
        .select("-correctAnswer")
        .exec()
    : [];
  const questionsById = new Map<string, (typeof questions)[number]>();
  for (const question of questions) {
    questionsById.set(question._id.toString(), question);
  }
  const orderedQuestions = assignments.flatMap((assignment) => {
    const question = questionsById.get(assignment.questionId.toString());
    if (!question) {
      return [];
    }

    const { correctAnswer: _correctAnswer, ...questionData } = question.toObject();
    return [{ ...questionData, order: assignment.order }];
  });

  return { quiz, questions: orderedQuestions };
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

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: -1 })
    .exec();
  if (order > assignments.length) {
    return { status: "invalid-order" as const };
  }

  const assignmentsToShift = assignments.filter(
    (assignment) => assignment.order >= order,
  );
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

const updateQuestionOrder = async (
  quizId: string,
  questionId: string,
  newOrder: number,
) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }

  const assignment = await QuizQuestionModel.findOne({
    quizId,
    questionId,
  }).exec();
  if (!assignment) {
    return { status: "assignment-not-found" as const };
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  if (newOrder >= assignments.length) {
    return { status: "invalid-order" as const };
  }

  if (assignment.order === newOrder) {
    return { status: "updated" as const, quizQuestion: assignment };
  }

  const previousOrder = assignment.order;
  const temporaryOrder = Math.max(...assignments.map(({ order }) => order)) + 1;

  assignment.order = temporaryOrder;
  await assignment.save();

  const assignmentsToShift = assignments
    .filter((item) => !item._id.equals(assignment._id) && (
      newOrder < previousOrder
        ? item.order >= newOrder && item.order < previousOrder
        : item.order > previousOrder && item.order <= newOrder
    ))
    .sort((left, right) =>
      newOrder < previousOrder
        ? right.order - left.order
        : left.order - right.order
    );

  for (const item of assignmentsToShift) {
    item.order += newOrder < previousOrder ? 1 : -1;
    await item.save();
  }

  assignment.order = newOrder;
  await assignment.save();

  return { status: "updated" as const, quizQuestion: assignment };
};

const beginQuiz = async (quizId: string) => {
  const quiz = await QuizModel.findById(quizId).exec();
  if (!quiz) {
    return null;
  }
  if (!quiz.isPublished) {
    return { quiz, questions: [] };
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  const questionIds = assignments.map(({ questionId }) => questionId);
  const questions = questionIds.length > 0
    ? await QuestionModel.find()
        .where("_id")
        .in(questionIds)
        .select("-correctAnswer")
        .exec()
    : [];
  const questionsById = new Map<string, (typeof questions)[number]>();
  for (const question of questions) {
    questionsById.set(question._id.toString(), question);
  }
  const orderedQuestions = assignments.flatMap((assignment) => {
    const question = questionsById.get(assignment.questionId.toString());
    if (!question) {
      throw new Error("Assigned question not found.");
    }

    return [{ ...question.toObject(), order: assignment.order }];
  });

  return { quiz, questions: orderedQuestions };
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
  updateQuestionOrder,
  beginQuiz,
};