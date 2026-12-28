import { useParams } from "react-router-dom";
import { beginQuiz } from "../api/quiz.api";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";

function TakeQuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const startQuizMutation = useMutation({
    mutationFn: (quizId: string) => beginQuiz(quizId),
  });

  useEffect(() => {
    setCurrentQuestionIndex(0);
    setSelectedOptions({});
    if (quizId) {
      startQuizMutation.mutate(quizId);
    }
  }, [quizId]);

  if (startQuizMutation.isPending) {
    return <p>Loading quiz details...</p>;
  }

  if (startQuizMutation.isError) {
    return <p>Error: {startQuizMutation.error.message}</p>;
  }

  if (!startQuizMutation.isSuccess) {
    return null;
  }

  const quizSession = startQuizMutation.data;
  const { questions } = quizSession;
  const currentQuestion = questions[currentQuestionIndex];

  return (
    <main>
      <h1>{quizSession.quiz.title}</h1>
      <p>{quizSession.quiz.description}</p>
      {questions.length === 0 ? (
        <p>This quiz has no questions.</p>
      ) : (
        <>
          <p>
            Question {currentQuestionIndex + 1} of {questions.length}
          </p>
          <section aria-label={`Question ${currentQuestionIndex + 1}`}>
            <h2>{currentQuestion.text}</h2>
            <fieldset>
              <legend>Select an answer</legend>
              {currentQuestion.options.map((option) => (
                <label key={option._id}>
                  <input
                    type="radio"
                    name={`question-${currentQuestion._id}`}
                    value={option._id}
                    checked={selectedOptions[currentQuestion._id] === option._id}
                    onChange={() =>
                      setSelectedOptions((previous) => ({
                        ...previous,
                        [currentQuestion._id]: option._id,
                      }))
                    }
                  />
                  {option.text}
                </label>
              ))}
            </fieldset>
          </section>
          <nav aria-label="Question navigation">
            <button
              type="button"
              onClick={() => setCurrentQuestionIndex((index) => index - 1)}
              disabled={currentQuestionIndex === 0}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setCurrentQuestionIndex((index) => index + 1)}
              disabled={currentQuestionIndex === questions.length - 1}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </main>
  );
}

export default TakeQuizPage;