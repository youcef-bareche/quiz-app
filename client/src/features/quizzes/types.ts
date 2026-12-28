type Quiz = {
    _id: string;
    title: string;
    description: string;
}

type Question = {
    _id: string;
    order: number;
    text: string;
    options: Option[];
}

type Option = {
    _id: string;
    text: string;
}

type QuizSession = {
    quiz: Quiz;
    sessionId: string;
    questions: Question[];
}

export type { Quiz, Question, Option, QuizSession };