import { Router } from "express";
import { postQuiz } from "../controllers/quiz.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import quizValidator from "../validators/quiz.validator.js";

export const quizRouter = Router();

quizRouter.post("/quizzes", validateBody(quizValidator), postQuiz);