import { connect } from "mongoose";
import { app } from "./app.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  await connect(env.MONGODB_URI);

  app.listen(env.PORT, () => {
    console.log(`Server listening on port ${env.PORT}`);
  });
}

startServer().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exitCode = 1;
});
