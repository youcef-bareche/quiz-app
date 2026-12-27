import bcrypt from "bcrypt";
import { scrypt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/user.model.js";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";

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

  const password = await bcrypt.hash(input.password, 12);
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

function verifyLegacyScryptHash(password: string, hash: string): Promise<boolean> {
  const [algorithm, salt, derivedKeyHex] = hash.split("$");
  if (
    algorithm !== "scrypt" ||
    !salt ||
    !/^[a-f0-9]{32}$/.test(salt) ||
    !derivedKeyHex ||
    !/^[a-f0-9]{128}$/.test(derivedKeyHex)
  ) {
    return Promise.resolve(false);
  }

  const expectedKey = Buffer.from(derivedKeyHex, "hex");

  return new Promise((resolve, reject) => {
    scrypt(password, salt, expectedKey.length, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(timingSafeEqual(derivedKey, expectedKey));
    });
  });
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }

  return secret;
}

export async function loginUser(input: LoginInput) {
  const user = await UserModel.findOne({ email: input.email })
    .select("+password")
    .exec();

  if (!user) {
    return null;
  }

  const isLegacyHash = user.password.startsWith("scrypt$");
  const isValidPassword = isLegacyHash
    ? await verifyLegacyScryptHash(input.password, user.password)
    : await bcrypt.compare(input.password, user.password);

  if (!isValidPassword) {
    return null;
  }

  if (isLegacyHash) {
    user.password = await bcrypt.hash(input.password, 12);
    await user.save();
  }

  const token = jwt.sign({ sub: user.id }, getJwtSecret(), {
    expiresIn: "15m",
  });

  return { token, user };
}
