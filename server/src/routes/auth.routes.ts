import { Router } from "express";
import { postRegister } from "../controllers/auth.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import { registerValidator } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/register", validateBody(registerValidator), postRegister);
