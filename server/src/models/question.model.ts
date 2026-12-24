import { model, Schema, Types, type InferSchemaType } from "mongoose";

const optionSchema = new Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: true },
);

const questionSchema = new Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      type: [optionSchema],
      required: true,
      validate: {
        validator: (options: Types.DocumentArray<{ text: string }>) =>
          options.length >= 3 && options.length <= 5,
        message: "A question must have between three and five options.",
      },
    },
    correctAnswer: {
      type: Schema.Types.ObjectId,
      required: true,
      validate: {
        validator(this: { options: Types.DocumentArray<{ _id: Types.ObjectId }> }, correctAnswer: Types.ObjectId) {
          return this.options.some((option) => option._id.equals(correctAnswer));
        },
        message: "The correct answer must reference one of the question options.",
      },
    }
  },
  {
    timestamps: {
      createdAt: "creationDate",
      updatedAt: "modificationDate",
    },
  },
);

export type Question = InferSchemaType<typeof questionSchema>;

export const QuestionModel = model<Question>("Question", questionSchema);
