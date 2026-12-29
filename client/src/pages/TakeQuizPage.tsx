import { useParams } from "react-router-dom";
import {
  beginQuiz,
  completeQuizSession,
  submitQuizAnswer,
} from "../api/quiz.api";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { QuizAnswerResult } from "../features/quizzes/types";

function TakeQuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [submittedAnswers, setSubmittedAnswers] = useState<
    Record<string, QuizAnswerResult>
  >({});
  const [answerErrorQuestionId, setAnswerErrorQuestionId] = useState<string | null>(
    null,
  );
  const startQuizMutation = useMutation({
    mutationFn: (quizId: string) => beginQuiz(quizId),
  });
  const submitAnswerMutation = useMutation({
    mutationFn: ({
      quizId,
      sessionId,
      questionId,
      selectedOption,
    }: {
      quizId: string;
      sessionId: string;
      questionId: string;
      selectedOption: string;
    }) =>
      submitQuizAnswer(quizId, { sessionId, questionId, selectedOption }),
    onSuccess: (result, variables) => {
      setSubmittedAnswers((previous) => ({
        ...previous,
        [variables.questionId]: result,
      }));
      setAnswerErrorQuestionId(null);
    },
    onError: (_error, variables) => {
      setAnswerErrorQuestionId(variables.questionId);
    },
  });
  const completeQuizMutation = useMutation({
    mutationFn: completeQuizSession,
  });

  useEffect(() => {
    setCurrentQuestionIndex(0);
    setSelectedOptions({});
    setSubmittedAnswers({});
    setAnswerErrorQuestionId(null);
    submitAnswerMutation.reset();
    completeQuizMutation.reset();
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

  if (completeQuizMutation.isSuccess) {
    const result = completeQuizMutation.data;
    return (
      <main>
        <h1>{quizSession.quiz.title}</h1>
        <h2>Quiz complete</h2>
        <p>
          Score: {result.score} of {result.totalQuestions}
        </p>
        <p>Result: {result.percentage}%</p>
      </main>
    );
  }

  if (questions.length === 0) {
    return (
      <main>
        <h1>{quizSession.quiz.title}</h1>
        <p>{quizSession.quiz.description}</p>
        <p>This quiz has no questions.</p>
      </main>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const selectedOption = selectedOptions[currentQuestion._id];
  const submittedAnswer = submittedAnswers[currentQuestion._id];
  const allQuestionsSubmitted = questions.every(
    (question) => submittedAnswers[question._id] !== undefined,
  );
  const correctOption = submittedAnswer
    ? currentQuestion.options.find(
        (option) => option._id === submittedAnswer.correctAnswer,
      )
    : undefined;

  const handleSubmitAnswer = () => {
    if (!quizId || !selectedOption || submittedAnswer) {
      return;
    }

    setAnswerErrorQuestionId(null);
    submitAnswerMutation.mutate({
      quizId,
      sessionId: quizSession.sessionId,
      questionId: currentQuestion._id,
      selectedOption,
    });
  };

  return (
    <main>
      <h1>{quizSession.quiz.title}</h1>
      <p>{quizSession.quiz.description}</p>
      <p>
        Question {currentQuestionIndex + 1} of {questions.length}
      </p>
      <section aria-label={`Question ${currentQuestionIndex + 1}`}>
        <h2>{currentQuestion.text}</h2>
        <fieldset disabled={Boolean(submittedAnswer) || submitAnswerMutation.isPending}>
          <legend>Select an answer</legend>
          {currentQuestion.options.map((option) => (
            <label key={option._id}>
              <input
                type="radio"
                name={`question-${currentQuestion._id}`}
                value={option._id}
                checked={selectedOption === option._id}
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
      {submittedAnswer ? (
        <p role="status">
          {submittedAnswer.isCorrect
            ? "Correct!"
            : `Incorrect. Correct answer: ${correctOption?.text ?? "unavailable"}`}
        </p>
      ) : (
        <button
          type="button"
          onClick={handleSubmitAnswer}
          disabled={!selectedOption || submitAnswerMutation.isPending}
        >
          {submitAnswerMutation.isPending ? "Submitting..." : "Submit answer"}
        </button>
      )}
      {submitAnswerMutation.isError &&
        answerErrorQuestionId === currentQuestion._id && (
          <p role="alert">Error: {submitAnswerMutation.error.message}</p>
        )}
      <nav aria-label="Question navigation">
        <button
          type="button"
          onClick={() => setCurrentQuestionIndex((index) => index - 1)}
          disabled={currentQuestionIndex === 0 || submitAnswerMutation.isPending}
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setCurrentQuestionIndex((index) => index + 1)}
          disabled={
            currentQuestionIndex === questions.length - 1 ||
            submitAnswerMutation.isPending
          }
        >
          Next
        </button>
      </nav>
      {allQuestionsSubmitted && (
        <section>
          <button
            type="button"
            onClick={() => completeQuizMutation.mutate(quizSession.sessionId)}
            disabled={completeQuizMutation.isPending}
          >
            {completeQuizMutation.isPending ? "Completing quiz..." : "Complete quiz"}
          </button>
          {completeQuizMutation.isError && (
            <p role="alert">Error: {completeQuizMutation.error.message}</p>
          )}
        </section>
      )}
    </main>
  );
}

export default TakeQuizPage;