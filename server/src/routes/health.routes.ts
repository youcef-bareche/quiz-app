import { Router } from "express";
import { getHealth, getHello, postHello } from "../controllers/health.controller.js";
import { validateBody } from "../middleware/validate-body.js";
import healthExampleValidator from "../validators/health.validator.js";

export const healthRouter = Router();

healthRouter.get("/", getHealth);
healthRouter.get("/hello", getHello);
healthRouter.post("/hello", validateBody(healthExampleValidator), postHello);