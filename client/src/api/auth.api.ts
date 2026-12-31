import apiFetch from "./client.js";

type LoginCredentials = {
  email: string;
  password: string;
};

type LoginResult = {
  token: string;
  user: AuthUser;
};

export type AuthUser = {
  id: string;
  username: string;
  email: string;
  isAdmin: boolean;
};

type RegisterCredentials = {
  username: string;
  email: string;
  password: string;
};

export const login = async (
  credentials: LoginCredentials,
): Promise<LoginResult> => {
  return apiFetch<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
};

export const getCurrentUser = async (): Promise<AuthUser> => {
  return apiFetch<AuthUser>("/auth/me");
};

export const register = async (
  credentials: RegisterCredentials,
): Promise<{ message: string; user: LoginResult["user"] }> => {
  return apiFetch<{ message: string; user: LoginResult["user"] }>(
    "/auth/register",
    {
      method: "POST",
      body: JSON.stringify(credentials),
    },
  );
};
