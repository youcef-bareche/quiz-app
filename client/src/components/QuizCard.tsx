import { Link } from "react-router-dom";
import type { Quiz } from "../features/quizzes/types.js";

type QuizCardProps = {
  quiz: Quiz;
};

function QuizCard({ quiz }: QuizCardProps) {
  return (
    <Link to={`/quizzes/${quiz._id}`}>  
        <article>
        <h2>{quiz.title}</h2>
        <p>{quiz.description}</p>
        </article>
    </Link>
  );
}

export default QuizCard;