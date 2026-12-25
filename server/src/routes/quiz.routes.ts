import { Router } from "express";
import {
  getQuiz,
  getQuizzes,
  postQuiz,
} from "../controllers/quiz.controller.js";
import {
  deleteQuestionById,
  postQuestion,
  putQuestion,
} from "../controllers/question.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import quizValidator from "../validators/quiz.validator.js";
import questionValidator, { updateQuestionValidator } from "../validators/question.validator.js";

export const quizRouter = Router();

quizRouter.post("/quizzes", validateBody(quizValidator), postQuiz);
quizRouter.get("/quizzes", getQuizzes);
quizRouter.get("/quizzes/:quizId", getQuiz);
quizRouter.post("/questions", validateBody(questionValidator), postQuestion);
quizRouter.put("/questions/:questionId", validateBody(updateQuestionValidator), putQuestion);
quizRouter.delete("/questions/:questionId", deleteQuestionById);