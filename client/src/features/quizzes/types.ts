type Quiz = {
    _id: string;
    title: string;
    description?: string;
    isPublished: boolean;
    creationDate?: string;
    questionCount?: number;
}

type Question = {
    _id: string;
    order: number;
    text: string;
    options: Option[];
}

type AdminQuestion = {
    _id: string;
    text: string;
    options: Option[];
    correctAnswer: string;
    creationDate?: string;
}

type Option = {
    _id: string;
    text: string;
}

type QuizSessionSelection = {
    questionId: string;
    selectedOption: string;
}

type QuizSessionAnswer = QuizSessionSelection & {
    isCorrect: boolean;
    correctAnswer: string;
}

type QuizSession = {
    quiz: Quiz;
    sessionId: string;
    questions: Question[];
    currentQuestionIndex: number;
    selectedOptions: QuizSessionSelection[];
    answers: QuizSessionAnswer[];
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

type UpdateQuizSessionProgressInput = {
    currentQuestionIndex: number;
    selectedOptions: QuizSessionSelection[];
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

type QuizAttemptSummary = {
    quizId: string;
    score: number;
    totalQuestions: number;
    percentage: number;
    creationDate: string;
}

export type {
    Quiz,
    Question,
    AdminQuestion,
    Option,
    QuizSessionSelection,
    QuizSessionAnswer,
    QuizSession,
    QuizDetails,
    SubmitQuizAnswerInput,
    UpdateQuizSessionProgressInput,
    QuizAnswerResult,
    QuizCompletionResult,
    QuizAttemptSummary,
};