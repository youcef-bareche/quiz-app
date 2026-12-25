import { Router } from "express";
import { postQuiz } from "../controllers/quiz.controller.js";
import { postQuestion } from "../controllers/question.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import quizValidator from "../validators/quiz.validator.js";
import questionValidator from "../validators/question.validator.js";

export const quizRouter = Router();

quizRouter.post("/quizzes", validateBody(quizValidator), postQuiz);
quizRouter.post("/questions", validateBody(questionValidator), postQuestion);