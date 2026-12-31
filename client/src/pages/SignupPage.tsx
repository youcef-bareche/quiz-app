import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { login, register } from "../api/auth.api";
import { storeAuthSession } from "../api/auth-session";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import "./AuthPage.css";

function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const signupMutation = useMutation({
    mutationFn: async () => {
      await register({ username, email, password });
      return login({ email, password });
    },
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
    signupMutation.mutate();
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
          <Link className="login-link" to="/login">
            Log in
            <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <main className="auth-main">
        <section className="auth-intro" aria-labelledby="signup-title">
          <div className="hero-kicker">
            <span>New account</span>
            <span className="hero-kicker-line" />
            <span>Join the quiz</span>
          </div>
          <h1 id="signup-title">Create your <span>account.</span></h1>
        </section>

        <section className="auth-panel" aria-label="Sign up form">
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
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
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <button type="submit" disabled={signupMutation.isPending}>
              <span>{signupMutation.isPending ? "Creating account..." : "Sign up"}</span>
              <span aria-hidden="true">↗</span>
            </button>
          </form>
          {signupMutation.isError && (
            <p className="auth-error" role="alert">
              {signupMutation.error.message}
            </p>
          )}
          <p className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </section>
      </main>
    </div>
  );
}

export default SignupPage;
