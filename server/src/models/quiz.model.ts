import { model, Schema, type InferSchemaType } from "mongoose";
import { UserModel } from "./user.model.js";

const quizSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: false,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isPublished: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    timestamps: {
      createdAt: "creationDate",
      updatedAt: "modificationDate",
    },
  },
);

quizSchema.pre("save", async function () {
  if (!this.isNew || this.$locals.skipAdminCheck === true) {
    return;
  }

  const adminCreator = await UserModel.exists({
    _id: this.createdBy,
    isAdmin: true,
  });

  if (!adminCreator) {
    throw new Error("Only admin users can create quizzes.");
  }
});

quizSchema.index({ isPublished: 1, creationDate: -1 });

export type Quiz = InferSchemaType<typeof quizSchema>;

export const QuizModel = model<Quiz>("Quiz", quizSchema);
