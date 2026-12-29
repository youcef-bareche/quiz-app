import apiFetch from "./client.js";

type LoginCredentials = {
  email: string;
  password: string;
};

type LoginResult = {
  token: string;
  user: {
    id: string;
    username: string;
    email: string;
    isAdmin: boolean;
  };
};

export const login = async (
  credentials: LoginCredentials,
): Promise<LoginResult> => {
  return apiFetch<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
};
