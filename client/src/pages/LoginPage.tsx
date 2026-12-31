import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { login } from "../api/auth.api";
import { storeAuthSession } from "../api/auth-session";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import "./AuthPage.css";

function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: ({ token, user }) => {
      storeAuthSession(token, user.id);
      const returnTo = searchParams.get("returnTo");
      const destination =
        returnTo?.startsWith("/") && !returnTo.startsWith("//")
          ? returnTo
          : "/";
      navigate(destination, { replace: true });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="auth-page">
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="Quiz App home">
          <span className="brand-mark">Q</span>
          <span>Quiz App</span>
        </Link>
        <nav className="account-actions" aria-label="Account">
          <AdminWorkspaceLink />
          <Link className="signup-link" to="/signup">
            Sign up
            <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <main className="auth-main">
        <section className="auth-intro" aria-labelledby="login-title">
          <div className="hero-kicker">
            <span>Welcome back</span>
            <span className="hero-kicker-line" />
            <span>Account access</span>
          </div>
          <h1 id="login-title">Pick up <span>where left off.</span></h1>
        </section>

        <section className="auth-panel" aria-label="Log in form">
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="auth-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <button type="submit" disabled={loginMutation.isPending}>
              <span>{loginMutation.isPending ? "Logging in..." : "Log in"}</span>
              <span aria-hidden="true">↗</span>
            </button>
          </form>
          {loginMutation.isError && (
            <p className="auth-error" role="alert">
              {loginMutation.error.message}
            </p>
          )}
          <p className="auth-switch">
            Need an account? <Link to="/signup">Sign up</Link>
          </p>
        </section>
      </main>
    </div>
  );
}

export default LoginPage;
