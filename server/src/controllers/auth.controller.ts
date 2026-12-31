import type { Request, Response } from "express";
import type { LoginInput, RegisterInput } from "../validators/auth.validator.js";
import { loginUser, registerUser } from "../services/auth.service.js";

export const postRegister = async (
  req: Request<{}, {}, RegisterInput>,
  res: Response,
) => {
  const user = await registerUser(req.body);

  if (!user) {
    return res.status(409).json({ message: "Username or email is already in use" });
  }

  res.status(201).json({
    message: "User registered successfully",
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      isAdmin: user.isAdmin,
    },
  });
};

export const postLogin = async (
  req: Request<{}, {}, LoginInput>,
  res: Response,
) => {
  const result = await loginUser(req.body);

  if (!result) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  res.status(200).json({
    token: result.token,
    user: {
      id: result.user.id,
      username: result.user.username,
      email: result.user.email,
      isAdmin: result.user.isAdmin,
    },
  });
};

export const getMe = (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  res.status(200).json(req.user);
};
