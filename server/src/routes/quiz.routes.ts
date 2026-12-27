import { Router } from "express";
import {
  getQuiz,
  getQuizzes,
  postQuiz,
  putQuiz,
  deleteQuizById,
  patchQuizPublication,
  postQuizQuestion,
  deleteQuizQuestion,
  patchQuizQuestionOrder,
  postBeginQuiz,
  postQuizAnswer,
  postCompleteQuizSession,
} from "../controllers/quiz.controller.js";
import {
  deleteQuestionById,
  postQuestion,
  putQuestion,
} from "../controllers/question.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import quizValidator, {
  quizPublicationValidator,
  quizAnswerValidator,
  updateQuizValidator,
} from "../validators/quiz.validator.js";
import questionValidator, { updateQuestionValidator } from "../validators/question.validator.js";
import {
  quizQuestionAssignmentValidator,
  quizQuestionOrderValidator,
} from "../validators/quiz-question.validator.js";

export const quizRouter = Router();

quizRouter.post("/quizzes", validateBody(quizValidator), postQuiz);
quizRouter.get("/quizzes", getQuizzes);
quizRouter.get("/quizzes/:quizId", getQuiz);
quizRouter.put("/quizzes/:quizId", validateBody(updateQuizValidator), putQuiz);
quizRouter.delete("/quizzes/:quizId", deleteQuizById);
quizRouter.patch(
  "/quizzes/:quizId/publication",
  validateBody(quizPublicationValidator),
  patchQuizPublication,
);
quizRouter.post(
  "/quizzes/:quizId/questions",
  validateBody(quizQuestionAssignmentValidator),
  postQuizQuestion,
);
quizRouter.delete(
  "/quizzes/:quizId/questions/:questionId",
  deleteQuizQuestion,
);
quizRouter.patch(
  "/quizzes/:quizId/questions/:questionId",
  validateBody(quizQuestionOrderValidator),
  patchQuizQuestionOrder,
);
quizRouter.post("/quizzes/:quizId/begin", postBeginQuiz);
quizRouter.post(
  "/quizzes/:quizId/answer",
  validateBody(quizAnswerValidator),
  postQuizAnswer,
);
quizRouter.post(
  "/quiz-sessions/:sessionId/complete",
  postCompleteQuizSession,
);
quizRouter.post("/questions", validateBody(questionValidator), postQuestion);
quizRouter.put("/questions/:questionId", validateBody(updateQuestionValidator), putQuestion);
quizRouter.delete("/questions/:questionId", deleteQuestionById);