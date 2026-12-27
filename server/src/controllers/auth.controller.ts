import type { Request, Response } from "express";
import type { RegisterInput } from "../validators/auth.validator.js";
import { registerUser } from "../services/auth.service.js";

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
