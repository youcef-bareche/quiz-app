import { model, Schema, type InferSchemaType } from "mongoose";

const quizQuestionSchema = new Schema({
  quizId: {
    type: Schema.Types.ObjectId,
    ref: "Quiz",
    required: true,
  },
  questionId: {
    type: Schema.Types.ObjectId,
    ref: "Question",
    required: true,
  },
  order: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: "Order must be a non-negative integer.",
    },
  },
});

quizQuestionSchema.index({ quizId: 1, questionId: 1 }, { unique: true });
quizQuestionSchema.index({ quizId: 1, order: 1 }, { unique: true });

export type QuizQuestion = InferSchemaType<typeof quizQuestionSchema>;

export const QuizQuestionModel = model<QuizQuestion>(
  "QuizQuestion",
  quizQuestionSchema,
);
