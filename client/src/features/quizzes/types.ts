type Quiz = {
    _id: string;
    title: string;
    description: string;
    isPublished: boolean;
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

type QuizDetails = {
    quiz: Quiz;
    questions: Question[];
}

type SubmitQuizAnswerInput = {
    sessionId: string;
    questionId: string;
    selectedOption: string;
}

type QuizAnswerResult = {
    isCorrect: boolean;
    correctAnswer: string;
}

type QuizCompletionResult = {
    score: number;
    totalQuestions: number;
    percentage: number;
}

export type {
    Quiz,
    Question,
    Option,
    QuizSession,
    QuizDetails,
    SubmitQuizAnswerInput,
    QuizAnswerResult,
    QuizCompletionResult,
};