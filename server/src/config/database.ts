import { connect, disconnect } from "mongoose";
import { env } from "./env.js";

export async function connectDatabase(): Promise<void> {
  await connect(env.MONGODB_URI);
}

export async function disconnectDatabase(): Promise<void> {
  await disconnect();
}
