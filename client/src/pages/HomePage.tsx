import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getQuizzes } from "../api/quiz.api";
import type { Quiz } from "../features/quizzes/types";
import QuizCard from "../components/QuizCard";
import AdminWorkspaceLink from "../components/AdminWorkspaceLink";
import { getAuthToken } from "../api/auth-session";
import "./HomePage.css";

function HomePage() {
    const {data: quizzes, isPending, isError, error} = useQuery<Quiz[]>({
        queryKey: ["quizzes"],
        queryFn: getQuizzes,
    });
    const [searchTerm, setSearchTerm] = useState("");
    const [difficultyFilter, setDifficultyFilter] = useState("all");

    const publishedQuizzes = quizzes?.filter((quiz) => quiz.isPublished) ?? [];
    const isAuthenticated = Boolean(getAuthToken());
    const getQuizDifficulty = (quiz: Quiz) => {
        const questionCount = quiz.questionCount ?? 0;
        if (questionCount <= 5) {
            return "quick";
        }
        if (questionCount <= 10) {
            return "medium";
        }
        return "challenging";
    };
    const filteredQuizzes = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase();

        return publishedQuizzes.filter((quiz) => {
            const matchesSearch =
                normalizedSearch.length === 0 ||
                quiz.title.toLowerCase().includes(normalizedSearch) ||
                (quiz.description ?? "").toLowerCase().includes(normalizedSearch);
            const matchesDifficulty =
                difficultyFilter === "all" ||
                getQuizDifficulty(quiz) === difficultyFilter;

            return matchesSearch && matchesDifficulty;
        });
    }, [publishedQuizzes, searchTerm, difficultyFilter]);

    return (
        <div className="home-page">
            <header className="home-header">
                <Link className="home-brand" to="/" aria-label="Quiz App home">
                    <span className="brand-mark">Q</span>
                    <span>Quiz App</span>
                </Link>
                {isAuthenticated ? (
                    <nav className="account-actions" aria-label="Account">
                        <Link className="login-link" to="/dashboard">
                            Account
                            <span aria-hidden="true">↗</span>
                        </Link>
                        <AdminWorkspaceLink />
                    </nav>
                ) : (
                    <nav className="auth-links" aria-label="Account">
                        <Link className="login-link" to="/login">Log in</Link>
                        <Link className="signup-link" to="/signup">
                            Sign up
                            <span aria-hidden="true">↗</span>
                        </Link>
                    </nav>
                )}
            </header>

            <main>
                <section className="home-hero" aria-labelledby="home-title">
                    <div className="hero-kicker">
                        <span>Knowledge check</span>
                        <span className="hero-kicker-line" />
                        <span>Vol. 01</span>
                    </div>
                    <h1 id="home-title">
                        Test what
                        <span>you know.</span>
                    </h1>
                    <p className="hero-copy">
                        Short challenges. Immediate answers. A better reason
                        to prove yourself.
                    </p>
                </section>

                <section className="quiz-section" aria-labelledby="quiz-list-title">
                    <div className="quiz-section-heading">
                        <h2 id="quiz-list-title">Pick a quiz</h2>
                        {!isPending && !isError && (
                            <span>
                                {String(filteredQuizzes.length).padStart(2, "0")} shown
                            </span>
                        )}
                    </div>

                    {!isPending && !isError && publishedQuizzes.length > 0 && (
                        <div className="quiz-discovery" aria-label="Quiz discovery">
                            <label className="quiz-search">
                                <span>Search quizzes</span>
                                <input
                                    type="search"
                                    value={searchTerm}
                                    onChange={(event) => setSearchTerm(event.target.value)}
                                    placeholder="Title or topic"
                                />
                            </label>
                            <div className="quiz-filters" aria-label="Filter by quiz length">
                                {[
                                    ["all", "All"],
                                    ["quick", "Quick"],
                                    ["medium", "Medium"],
                                    ["challenging", "Challenging"],
                                ].map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        className={difficultyFilter === value ? "is-active" : ""}
                                        aria-pressed={difficultyFilter === value}
                                        onClick={() => setDifficultyFilter(value)}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {isPending && (
                        <div className="quiz-grid" aria-label="Loading quizzes">
                            {[0, 1, 2].map((item) => (
                                <div className="quiz-card-skeleton" key={item}>
                                    <span />
                                    <span />
                                    <span />
                                </div>
                            ))}
                        </div>
                    )}

                    {isError && (
                        <div className="home-state home-state-error" role="alert">
                            <span>Something went wrong.</span>
                            <p>{error.message}</p>
                        </div>
                    )}

                    {!isPending && !isError && publishedQuizzes.length === 0 && (
                        <div className="home-state">
                            <span>No quizzes available.</span>
                            <p>Check back soon for the next challenge.</p>
                        </div>
                    )}

                    {!isPending &&
                        !isError &&
                        publishedQuizzes.length > 0 &&
                        filteredQuizzes.length === 0 && (
                            <div className="home-state" role="status">
                                <span>No matching quizzes.</span>
                                <p>Try another search or filter.</p>
                                <button
                                    className="quiz-clear-filters"
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm("");
                                        setDifficultyFilter("all");
                                    }}
                                >
                                    Clear filters
                                </button>
                            </div>
                        )}

                    {!isPending && !isError && filteredQuizzes.length > 0 && (
                        <div className="quiz-grid">
                            {filteredQuizzes.map((quiz, index) => (
                                <QuizCard
                                    key={quiz._id}
                                    quiz={quiz}
                                    index={index}
                                />
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}

export default HomePage;