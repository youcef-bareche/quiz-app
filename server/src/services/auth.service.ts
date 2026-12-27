import { randomBytes, scrypt } from "node:crypto";
import { UserModel } from "../models/user.model.js";
import type { RegisterInput } from "../validators/auth.validator.js";

function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");

  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(`scrypt$${salt}$${derivedKey.toString("hex")}`);
    });
  });
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export async function registerUser(input: RegisterInput) {
  const existingUser = await UserModel.exists({
    $or: [{ username: input.username }, { email: input.email }],
  });

  if (existingUser) {
    return null;
  }

  const password = await hashPassword(input.password);
  const user = new UserModel({
    username: input.username,
    email: input.email,
    password,
    isAdmin: false,
  });

  try {
    return await user.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return null;
    }

    throw error;
  }
}
