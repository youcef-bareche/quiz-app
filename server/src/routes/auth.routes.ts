import { Router } from "express";
import { getMe, postLogin, postRegister } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { validateBody } from "../middleware/validate-body.js";
import { loginValidator, registerValidator } from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/register", validateBody(registerValidator), postRegister);
authRouter.post("/login", validateBody(loginValidator), postLogin);
authRouter.get("/me", authenticate, getMe);
