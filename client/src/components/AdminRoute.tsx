import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { getCurrentUser } from "../api/auth.api";
import { ApiError } from "../api/client";
import { clearAuthSession, getAuthToken } from "../api/auth-session";

type AdminRouteProps = {
  children: ReactNode;
};

function AdminRoute({ children }: AdminRouteProps) {
  const isAuthenticated = Boolean(getAuthToken());
  const userQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    enabled: isAuthenticated,
    staleTime: 0,
  });

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (userQuery.isPending) {
    return <main className="admin-route-state">Checking administrator access...</main>;
  }

  if (userQuery.isError) {
    if (userQuery.error instanceof ApiError && userQuery.error.status === 401) {
      clearAuthSession();
      return <Navigate to="/login" replace />;
    }

    return (
      <main className="admin-route-state" role="alert">
        <p>Could not verify administrator access: {userQuery.error.message}</p>
        <button type="button" onClick={() => void userQuery.refetch()}>
          Try again
        </button>
      </main>
    );
  }

  if (!userQuery.data.isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default AdminRoute;
