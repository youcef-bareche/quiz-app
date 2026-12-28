import type { Quiz } from "../features/quizzes/types.js";

type QuizCardProps = {
  quiz: Quiz;
};

function QuizCard({ quiz }: QuizCardProps) {
  return (
    <article>
      <h2>{quiz.title}</h2>
      <p>{quiz.description}</p>
    </article>
  );
}

export default QuizCard;