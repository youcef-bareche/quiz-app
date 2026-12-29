import { Link, useNavigate, useParams } from "react-router-dom";
import { getQuizById } from "../api/quiz.api";
import type { QuizDetails } from "../features/quizzes/types";
import { useQuery } from "@tanstack/react-query";
import { getAuthToken } from "../api/auth-session";

function QuizDetailsPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const {data: quizDetails, isPending, isError, error} = useQuery<QuizDetails>({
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
      <h1>{quizDetails.quiz.title}</h1>
      <p>{quizDetails.quiz.description}</p>
      <p>Questions: {quizDetails.questions.length}</p>
      {getAuthToken() ? (
        <p>Your quiz progress will be saved to your account.</p>
      ) : (
        <p>
          <Link to={`/login?returnTo=${encodeURIComponent(`/quizzes/${quizId}/take`)}`}>
            Log in to save your progress to your account.
          </Link>
        </p>
      )}
      <button
        type="button"
        onClick={() => navigate(`/quizzes/${quizId}/take`)}
        disabled={!quizId}
      >
        Begin quiz
      </button>
    </main>
  );
}

export default QuizDetailsPage;