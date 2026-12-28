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
export type { Quiz, Question, Option };