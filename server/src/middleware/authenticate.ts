import jwt from "jsonwebtoken";
import type { RequestHandler } from "express";
import { getJwtSecret } from "../config/jwt.js";
import { UserModel } from "../models/user.model.js";

const unauthorized = (res: Parameters<RequestHandler>[1]) =>
  res.status(401).json({ message: "Unauthorized" });

export const authenticate: RequestHandler = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return unauthorized(res);
  }

  const secret = getJwtSecret();
  let payload: string | jwt.JwtPayload;

  try {
    payload = jwt.verify(match[1], secret, { algorithms: ["HS256"] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return unauthorized(res);
    }

    throw error;
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    !/^[a-f\d]{24}$/i.test(payload.sub)
  ) {
    return unauthorized(res);
  }

  const user = await UserModel.findById(payload.sub)
    .select("-password")
    .exec();

  if (!user) {
    return unauthorized(res);
  }

  req.user = {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: user.isAdmin,
  };
  next();
};

export const optionalAuthenticate: RequestHandler = (req, res, next) => {
  if (!req.get("Authorization")) {
    return next();
  }

  return authenticate(req, res, next);
};
