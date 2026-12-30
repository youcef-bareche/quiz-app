const authTokenKey = "quiz-app:auth-token";
const authUserIdKey = "quiz-app:auth-user-id";

export function getAuthToken(): string | null {
  return sessionStorage.getItem(authTokenKey);
}

export function getAuthUserId(): string | null {
  return sessionStorage.getItem(authUserIdKey);
}

export function storeAuthSession(token: string, userId: string): void {
  sessionStorage.setItem(authTokenKey, token);
  sessionStorage.setItem(authUserIdKey, userId);
}

export function clearAuthSession(): void {
  sessionStorage.removeItem(authTokenKey);
  sessionStorage.removeItem(authUserIdKey);
}
