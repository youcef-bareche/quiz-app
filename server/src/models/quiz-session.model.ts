import { model, Schema, Types, type InferSchemaType } from "mongoose";

const sessionOptionSchema = new Schema(
  {
    optionId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
  },
  { _id: false },
);

const sessionQuestionSchema = new Schema(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    order: {
      type: Number,
      required: true,
      min: 0,
    },
    text: {
      type: String,
      required: true,
    },
    options: {
      type: [sessionOptionSchema],
      required: true,
    },
    correctAnswer: {
      type: Schema.Types.ObjectId,
      required: true,
      validate: {
        validator(
          this: { options: Types.DocumentArray<{ optionId: Types.ObjectId }> },
          correctAnswer: Types.ObjectId,
        ) {
          return this.options.some((option) => option.optionId.equals(correctAnswer));
        },
        message: "The correct answer must reference one of the snapshotted options.",
      },
    },
  },
  { _id: false },
);

const sessionAnswerSchema = new Schema(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    selectedOption: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    isCorrect: {
      type: Boolean,
      required: true,
    },
    answeredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false },
);

const sessionSelectionSchema = new Schema(
  {
    questionId: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    selectedOption: {
      type: Schema.Types.ObjectId,
      required: true,
    },
  },
  { _id: false },
);

const quizSessionSchema = new Schema(
  {
    quiz: {
      type: Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    questions: {
      type: [sessionQuestionSchema],
      required: true,
    },
    answers: {
      type: [sessionAnswerSchema],
      required: true,
      default: [],
    },
    currentQuestionIndex: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    selectedOptions: {
      type: [sessionSelectionSchema],
      required: true,
      default: [],
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      required: true,
      default: "in_progress",
    },
  },
  { versionKey: "__v" },
);

export type QuizSession = InferSchemaType<typeof quizSessionSchema>;

export const QuizSessionModel = model<QuizSession>(
  "QuizSession",
  quizSessionSchema,
);
