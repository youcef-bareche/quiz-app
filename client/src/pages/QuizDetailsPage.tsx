import { useParams } from "react-router-dom";
import { getQuizById } from "../api/quiz.api";
import type { Quiz } from "../features/quizzes/types";
import { useQuery } from "@tanstack/react-query";

function QuizDetailsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const {data: quiz, isPending, isError, error} = useQuery<Quiz>({
    queryKey: ["quiz", quizId],
    queryFn: () => getQuizById(quizId!),
    enabled: Boolean(quizId),
  });

  if (isPending) {
    return <p>Loading quiz details...</p>;
  }

  if (isError) {
    return <p>Error: {error.message}</p>;
  }

  return (
    <main>
      <h1>{quiz.title}</h1>
      <p>{quiz.description}</p>
    </main>
  );
}

export default QuizDetailsPage;