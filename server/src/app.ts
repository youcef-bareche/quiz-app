import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { quizRouter } from "./routes/quiz.routes.js";
import { errorHandler } from "./middleware/error-handler.js";

export const app = express();

app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/health", healthRouter);
app.use("/api", quizRouter);

app.use(errorHandler);
