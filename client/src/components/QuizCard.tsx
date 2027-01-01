import { Link } from "react-router-dom";
import type { Quiz } from "../features/quizzes/types.js";

type QuizCardProps = {
  quiz: Quiz;
  index?: number;
};

function QuizCard({ quiz, index = 0 }: QuizCardProps) {
  const questionCount = quiz.questionCount ?? 0;
  const difficulty =
    questionCount <= 5
      ? "Quick"
      : questionCount <= 10
        ? "Medium"
        : "Challenging";

  return (
    <Link className="quiz-card" to={`/quizzes/${quiz._id}`}>
        <article>
            <div className="quiz-card-top">
                <span className="quiz-card-number">
                    {String(index + 1).padStart(2, "0")}
                </span>
                <div className="quiz-card-meta">
                    <span>{questionCount} questions</span>
                    <span>{difficulty}</span>
                </div>
                <span className="quiz-card-arrow" aria-hidden="true">↗</span>
            </div>
            <div className="quiz-card-copy">
                <h2>{quiz.title}</h2>
                <p>{quiz.description}</p>
            </div>
            <div className="quiz-card-action">
                <span>Take the quiz</span>
            </div>
        </article>
    </Link>
  );
}

export default QuizCard;