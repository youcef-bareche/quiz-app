import { useQuery } from "@tanstack/react-query";
import {getQuizzes} from "../api/quiz.api";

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
            {quizzes && quizzes.length > 0 ? (
                <ul>
                    {quizzes.map((quiz) => (
                        <li key={quiz._id}>
                            <h2>{quiz.title}</h2>
                            <p>{quiz.description}</p>
                        </li>
                    ))}
                </ul>
            ) : (
                <p>No quizzes available.</p>
            )}
        </main>
    );
}

export default HomePage;