import type { Request, Response } from "express";
import { Types } from "mongoose";
import {
  quizIdValidator,
  type QuizPublicationInput,
  type Quiz,
  type QuizAnswerInput,
  type QuizSessionProgressInput,
  type UpdateQuizInput,
} from "../validators/quiz.validator.js";
import type {
  QuizQuestionAssignmentInput,
  QuizQuestionsBatchAssignmentInput,
  QuizQuestionOrderInput,
} from "../validators/quiz-question.validator.js";
import {
  createQuiz,
  getPublishedQuizzes,
  getAllQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  setQuizPublished,
  assignQuestionToQuiz,
  getQuizQuestionsForAdmin,
  assignQuestionsToQuiz,
  removeQuestionFromQuiz,
  updateQuestionOrder,
  beginQuiz,
  submitQuizAnswer,
  completeQuizSession,
  saveQuizSessionProgress,
  getAttemptsForUser,
  getAttemptById,
  getQuizSessionById,
} from "../services/quiz.service.js";

export const postQuiz = async (req: Request<{}, {}, Quiz>, res: Response) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const { title, description } = req.body;
  const quiz = await createQuiz(
    title,
    description,
    new Types.ObjectId(req.user.id),
  );

  res.status(201).json({
    message: "Quiz created successfully",
    quiz,
  });
};

export const getQuizzes = async (req: Request, res: Response) => {
  const quizzes = await getPublishedQuizzes();
  res.status(200).json(quizzes);
}

export const getAdminQuizzes = async (_req: Request, res: Response) => {
  const quizzes = await getAllQuizzes();
  res.status(200).json(quizzes);
};

export const getMyAttempts = async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const attempts = await getAttemptsForUser(new Types.ObjectId(req.user.id));
  res.status(200).json(
    attempts.map((attempt) => ({
      quizId: attempt.quiz.toString(),
      score: attempt.correctAnswers,
      totalQuestions: attempt.totalQuestions,
      percentage: attempt.percentage,
      creationDate: attempt.creationDate,
    })),
  );
};

export const getAttempt = async (
  req: Request<{ attemptId: string }>,
  res: Response,
) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const attemptIdResult = quizIdValidator.safeParse(req.params.attemptId);
  if (!attemptIdResult.success) {
    res.status(400).json({ message: "Invalid attempt ID" });
    return;
  }

  const attempt = await getAttemptById(
    attemptIdResult.data,
    new Types.ObjectId(req.user.id),
  );
  if (!attempt) {
    res.status(404).json({ message: "Attempt not found" });
    return;
  }

  res.status(200).json({
    attemptId: attempt._id.toString(),
    quizId: attempt.quiz.toString(),
    score: attempt.correctAnswers,
    totalQuestions: attempt.totalQuestions,
    percentage: attempt.percentage,
    creationDate: attempt.creationDate,
    answers: attempt.answers.map((answer) => ({
      questionId: answer.question.toString(),
      questionSnapshot: {
        text: answer.questionSnapshot.text,
        options: answer.questionSnapshot.options.map((option) => ({
          optionId: option.optionId.toString(),
          text: option.text,
        })),
        correctAnswer: answer.questionSnapshot.correctAnswer.toString(),
      },
      selectedOption: answer.selectedOption.toString(),
      isCorrect: answer.isCorrect,
    })),
  });
};

export const getQuiz = async (req: Request<{ quizId: string }>, res: Response) => {
  const { quizId } = req.params;
  const quiz = await getQuizById(quizId);

  if (!quiz) {
    return res.status(404).json({ message: "Quiz not found" });
  }

  res.status(200).json(quiz);
}

export const putQuiz = async (
  req: Request<{ quizId: string }, {}, UpdateQuizInput>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const quiz = await updateQuiz(quizIdResult.data, req.body);
  if (!quiz) {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }

  res.status(200).json({
    message: "Quiz updated successfully",
    quiz,
  });
};

export const deleteQuizById = async (
  req: Request<{ quizId: string }>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const quiz = await deleteQuiz(quizIdResult.data);
  if (!quiz) {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }

  res.status(200).json({ message: "Quiz deleted successfully" });
};

export const patchQuizPublication = async (
  req: Request<{ quizId: string }, {}, QuizPublicationInput>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const result = await setQuizPublished(
    quizIdResult.data,
    req.body.isPublished,
  );
  if (!result) {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }
  if (result.status === "no-questions") {
    res.status(400).json({
      message: "A quiz must have at least one question before it can be published",
    });
    return;
  }

  res.status(200).json({
    message: result.quiz.isPublished
      ? "Quiz published successfully"
      : "Quiz unpublished successfully",
    quiz: result.quiz,
  });
};

export const postQuizQuestion = async (
  req: Request<{ quizId: string }, {}, QuizQuestionAssignmentInput>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const result = await assignQuestionToQuiz(
    quizIdResult.data,
    req.body.questionId,
    req.body.order,
  );

  if (result.status === "quiz-not-found" || result.status === "question-not-found") {
    res.status(404).json({
      message: result.status === "quiz-not-found" ? "Quiz not found" : "Question not found",
    });
    return;
  }

  if (result.status === "already-assigned") {
    res.status(409).json({ message: "Question is already assigned to this quiz" });
    return;
  }
  if (result.status === "invalid-order") {
    res.status(400).json({ message: "Order must be between 0 and the quiz question count" });
    return;
  }

  res.status(201).json({
    message: "Question assigned to quiz successfully",
    quizQuestion: result.quizQuestion,
  });
};

export const getAdminQuizQuestions = async (
  req: Request<{ quizId: string }>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const questions = await getQuizQuestionsForAdmin(quizIdResult.data);
  if (!questions) {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }

  res.status(200).json(questions);
};

export const postQuizQuestions = async (
  req: Request<{ quizId: string }, {}, QuizQuestionsBatchAssignmentInput>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const result = await assignQuestionsToQuiz(
    quizIdResult.data,
    req.body.questionIds,
  );

  if (result.status === "quiz-not-found") {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }
  if (result.status === "question-not-found") {
    res.status(404).json({ message: "One or more questions were not found" });
    return;
  }
  if (result.status === "already-assigned") {
    res.status(409).json({
      message: "One or more questions are already assigned to this quiz",
    });
    return;
  }

  res.status(201).json({
    message: "Questions assigned to quiz successfully",
    quizQuestions: result.quizQuestions,
  });
};

export const deleteQuizQuestion = async (
  req: Request<{ quizId: string; questionId: string }>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  const questionIdResult = quizIdValidator.safeParse(req.params.questionId);
  if (!quizIdResult.success || !questionIdResult.success) {
    res.status(400).json({ message: "Invalid quiz or question ID" });
    return;
  }

  const result = await removeQuestionFromQuiz(
    quizIdResult.data,
    questionIdResult.data,
  );

  if (result.status === "quiz-not-found") {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }
  if (result.status === "assignment-not-found") {
    res.status(404).json({ message: "Question is not assigned to this quiz" });
    return;
  }

  res.status(200).json({
    message: "Question removed from quiz successfully",
  });
};

export const patchQuizQuestionOrder = async (
  req: Request<
    { quizId: string; questionId: string },
    {},
    QuizQuestionOrderInput
  >,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  const questionIdResult = quizIdValidator.safeParse(req.params.questionId);
  if (!quizIdResult.success || !questionIdResult.success) {
    res.status(400).json({ message: "Invalid quiz or question ID" });
    return;
  }

  const result = await updateQuestionOrder(
    quizIdResult.data,
    questionIdResult.data,
    req.body.order,
  );

  if (result.status === "quiz-not-found") {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }
  if (result.status === "assignment-not-found") {
    res.status(404).json({ message: "Question is not assigned to this quiz" });
    return;
  }
  if (result.status === "invalid-order") {
    res.status(400).json({ message: "Order must be within the quiz question positions" });
    return;
  }

  res.status(200).json({
    message: "Question order updated successfully",
    quizQuestion: result.quizQuestion,
  });
};

export const postBeginQuiz = async (
  req: Request<{ quizId: string }>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const userId = req.user ? new Types.ObjectId(req.user.id) : undefined;
  const result = await beginQuiz(quizIdResult.data, userId);
  if (!result) {
    res.status(404).json({ message: "Quiz not found" });
    return;
  }

  res.status(200).json(result);
};

export const postQuizAnswer = async (
  req: Request<{ quizId: string }, {}, QuizAnswerInput>,
  res: Response,
) => {
  const quizIdResult = quizIdValidator.safeParse(req.params.quizId);
  if (!quizIdResult.success) {
    res.status(400).json({ message: "Invalid quiz ID" });
    return;
  }

  const { sessionId, questionId, selectedOption } = req.body;
  const result = await submitQuizAnswer(
    quizIdResult.data,
    sessionId,
    questionId,
    selectedOption,
  );

  if (result.status === "session-not-found") {
    res.status(404).json({ message: "Quiz session not found" });
    return;
  }
  if (result.status === "session-completed") {
    res.status(409).json({ message: "Quiz session is already completed" });
    return;
  }
  if (result.status === "question-not-in-session") {
    res.status(400).json({ message: "Question is not part of this quiz session" });
    return;
  }
  if (result.status === "invalid-option") {
    res.status(400).json({ message: "Selected option is not valid for this question" });
    return;
  }
  if (result.status === "already-answered") {
    res.status(409).json({ message: "Question has already been answered" });
    return;
  }
  res.status(200).json({
    isCorrect: result.isCorrect,
    correctAnswer: result.correctAnswer,
  });
};

export const patchQuizSessionProgress = async (
  req: Request<{ sessionId: string }, {}, QuizSessionProgressInput>,
  res: Response,
) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const sessionIdResult = quizIdValidator.safeParse(req.params.sessionId);
  if (!sessionIdResult.success) {
    res.status(400).json({ message: "Invalid quiz session ID" });
    return;
  }

  const result = await saveQuizSessionProgress(
    sessionIdResult.data,
    new Types.ObjectId(req.user.id),
    req.body,
  );
  if (result.status === "session-not-found") {
    res.status(404).json({ message: "Quiz session not found" });
    return;
  }
  if (result.status === "session-completed") {
    res.status(409).json({ message: "Quiz session is already completed" });
    return;
  }
  if (result.status === "invalid-progress") {
    res.status(400).json({ message: "Invalid quiz session progress" });
    return;
  }

  res.sendStatus(204);
};

export const getQuizSession = async (
  req: Request<{ sessionId: string }>,
  res: Response,
) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const sessionIdResult = quizIdValidator.safeParse(req.params.sessionId);
  if (!sessionIdResult.success) {
    res.status(400).json({ message: "Invalid quiz session ID" });
    return;
  }

  const session = await getQuizSessionById(
    sessionIdResult.data,
    new Types.ObjectId(req.user.id),
  );
  if (!session) {
    res.status(404).json({ message: "Quiz session not found" });
    return;
  }

  res.status(200).json(session);
};

export const postCompleteQuizSession = async (
  req: Request<{ sessionId: string }>,
  res: Response,
) => {
  const sessionIdResult = quizIdValidator.safeParse(req.params.sessionId);
  if (!sessionIdResult.success) {
    res.status(400).json({ message: "Invalid quiz session ID" });
    return;
  }

  const result = await completeQuizSession(sessionIdResult.data);
  if (result.status === "session-not-found") {
    res.status(404).json({ message: "Quiz session not found" });
    return;
  }
  if (result.status === "session-completed") {
    res.status(409).json({ message: "Quiz session is already completed" });
    return;
  }
  if (result.status === "incomplete") {
    res.status(400).json({ message: "Not all quiz questions have been answered" });
    return;
  }

  res.status(200).json({
    score: result.score,
    totalQuestions: result.totalQuestions,
    percentage: result.percentage,
    answers: result.answers.map((answer) => ({
      questionId: answer.questionId,
      selectedOption: answer.selectedOption,
      isCorrect: answer.isCorrect,
    })),
  });
};