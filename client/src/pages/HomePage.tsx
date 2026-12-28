import { useQuery } from "@tanstack/react-query";
import {getQuizzes} from "../api/quiz.api";
import type { Quiz } from "../features/quizzes/types";
import QuizCard from "../components/QuizCard";

function HomePage() {
    const {data: quizzes, isPending, isError, error} = useQuery<Quiz[]>({
        queryKey: ["quizzes"],
        queryFn: getQuizzes,
    });

    if (isPending) {
        return <p>Loading quizzes...</p>;
    }

    if (isError) {
        return <p>Error: {error.message}</p>;
    }
    return (
        <main>
            <h1>Quiz App</h1>
            <p>Test your knowledge with interactive quizzes.</p>
            <div>
                {quizzes && quizzes.length > 0 ? (
                    <ul>
                        {quizzes.map((quiz) => (
                            <QuizCard key={quiz._id} quiz={quiz} />
                        ))}
                    </ul>
                ) : (
                    <p>No quizzes available.</p>
                )}
            </div>
        </main>
    );
}

export default HomePage;