import { model, Schema, type InferSchemaType } from "mongoose";

const attemptOptionSnapshotSchema = new Schema(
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

const questionSnapshotSchema = new Schema(
  {
    text: {
      type: String,
      required: true,
    },
    options: {
      type: [attemptOptionSnapshotSchema],
      required: true,
    },
    correctAnswer: {
      type: Schema.Types.ObjectId,
      required: true,
    },
  },
  { _id: false },
);

const attemptAnswerSchema = new Schema(
  {
    question: {
      type: Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    questionSnapshot: {
      type: questionSnapshotSchema,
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
  },
  { _id: false },
);

const attemptSchema = new Schema(
  {
    session: {
      type: Schema.Types.ObjectId,
      ref: "QuizSession",
      required: true,
      unique: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    quiz: {
      type: Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },
    answers: {
      type: [attemptAnswerSchema],
      required: true,
      default: [],
    },
    correctAnswers: {
      type: Number,
      required: true,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 0,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: {
      createdAt: "creationDate",
      updatedAt: false,
    },
  },
);

attemptSchema.index({ user: 1, creationDate: -1 });
attemptSchema.index({ quiz: 1, creationDate: -1 });

export type Attempt = InferSchemaType<typeof attemptSchema>;

export const AttemptModel = model<Attempt>("Attempt", attemptSchema);
