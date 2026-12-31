import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getCurrentUser } from "../api/auth.api";
import { getAuthToken } from "../api/auth-session";
import "./AdminWorkspaceLink.css";

function AdminWorkspaceLink() {
  const isAuthenticated = Boolean(getAuthToken());
  const userQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    enabled: isAuthenticated,
    staleTime: 0,
  });

  if (
    userQuery.isFetching ||
    userQuery.isError ||
    !userQuery.data?.isAdmin
  ) {
    return null;
  }

  return (
    <Link className="admin-workspace-link" to="/admin">
      Admin<span className="admin-workspace-word"> workspace</span>
      <span aria-hidden="true">↗</span>
    </Link>
  );
}

export default AdminWorkspaceLink;
