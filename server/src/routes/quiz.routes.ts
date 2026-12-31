import { Router } from "express";
import {
  getQuiz,
  getQuizzes,
  getAdminQuizzes,
  postQuiz,
  putQuiz,
  deleteQuizById,
  patchQuizPublication,
  postQuizQuestion,
  getAdminQuizQuestions,
  postQuizQuestions,
  deleteQuizQuestion,
  patchQuizQuestionOrder,
  postBeginQuiz,
  postQuizAnswer,
  patchQuizSessionProgress,
  postCompleteQuizSession,
  getMyAttempts,
  getAttempt,
  getQuizSession,
} from "../controllers/quiz.controller.js";
import {
  deleteQuestionById,
  getAdminQuestions,
  postQuestion,
  putQuestion,
} from "../controllers/question.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import quizValidator, {
  quizPublicationValidator,
  quizAnswerValidator,
  quizSessionProgressValidator,
  updateQuizValidator,
} from "../validators/quiz.validator.js";
import questionValidator, { updateQuestionValidator } from "../validators/question.validator.js";
import {
  quizQuestionAssignmentValidator,
  quizQuestionsBatchAssignmentValidator,
  quizQuestionOrderValidator,
} from "../validators/quiz-question.validator.js";
import { authenticate, optionalAuthenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";

export const quizRouter = Router();

quizRouter.post("/quizzes", authenticate, requireAdmin, validateBody(quizValidator), postQuiz);
quizRouter.get("/quizzes", getQuizzes);
quizRouter.get("/quizzes/admin", authenticate, requireAdmin, getAdminQuizzes);
quizRouter.get("/quizzes/:quizId", getQuiz);
quizRouter.get("/attempts/me", authenticate, getMyAttempts);
quizRouter.get("/attempts/:attemptId", authenticate, getAttempt);
quizRouter.put(
  "/quizzes/:quizId",
  authenticate,
  requireAdmin,
  validateBody(updateQuizValidator),
  putQuiz,
);
quizRouter.delete("/quizzes/:quizId", authenticate, requireAdmin, deleteQuizById);
quizRouter.patch(
  "/quizzes/:quizId/publication",
  authenticate,
  requireAdmin,
  validateBody(quizPublicationValidator),
  patchQuizPublication,
);
quizRouter.post(
  "/quizzes/:quizId/questions/batch",
  authenticate,
  requireAdmin,
  validateBody(quizQuestionsBatchAssignmentValidator),
  postQuizQuestions,
);
quizRouter.get(
  "/quizzes/:quizId/questions",
  authenticate,
  requireAdmin,
  getAdminQuizQuestions,
);
quizRouter.post(
  "/quizzes/:quizId/questions",
  authenticate,
  requireAdmin,
  validateBody(quizQuestionAssignmentValidator),
  postQuizQuestion,
);
quizRouter.delete(
  "/quizzes/:quizId/questions/:questionId",
  authenticate,
  requireAdmin,
  deleteQuizQuestion,
);
quizRouter.patch(
  "/quizzes/:quizId/questions/:questionId",
  authenticate,
  requireAdmin,
  validateBody(quizQuestionOrderValidator),
  patchQuizQuestionOrder,
);
quizRouter.post("/quizzes/:quizId/begin", optionalAuthenticate, postBeginQuiz);
quizRouter.post(
  "/quizzes/:quizId/answer",
  validateBody(quizAnswerValidator),
  postQuizAnswer,
);
quizRouter.patch(
  "/quiz-sessions/:sessionId/progress",
  authenticate,
  validateBody(quizSessionProgressValidator),
  patchQuizSessionProgress,
);
quizRouter.get(
  "/quiz-sessions/:sessionId",
  authenticate,
  getQuizSession,
);
quizRouter.post(
  "/quiz-sessions/:sessionId/complete",
  postCompleteQuizSession,
);
quizRouter.get(
  "/questions",
  authenticate,
  requireAdmin,
  getAdminQuestions,
);
quizRouter.post(
  "/questions",
  authenticate,
  requireAdmin,
  validateBody(questionValidator),
  postQuestion,
);
quizRouter.put(
  "/questions/:questionId",
  authenticate,
  requireAdmin,
  validateBody(updateQuestionValidator),
  putQuestion,
);
quizRouter.delete(
  "/questions/:questionId",
  authenticate,
  requireAdmin,
  deleteQuestionById,
);