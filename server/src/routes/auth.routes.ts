import { Router } from "express";
import { postLogin, postRegister } from "../controllers/auth.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import { loginValidator, registerValidator } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/register", validateBody(registerValidator), postRegister);
authRouter.post("/login", validateBody(loginValidator), postLogin);
