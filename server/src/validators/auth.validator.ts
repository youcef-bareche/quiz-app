import * as z from "zod";

export const registerValidator = z.object({
  username: z.string().trim().min(1).toLowerCase(),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8),
});

export type RegisterInput = z.infer<typeof registerValidator>;

export const loginValidator = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginValidator>;
