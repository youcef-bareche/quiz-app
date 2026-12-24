import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError, Types } from "mongoose";
import { QuizModel } from "./quiz.model.js";

test("validates a quiz with a creator and defaults it to unpublished", async () => {
  const quiz = new QuizModel({
    title: "  Sample quiz  ",
    createdBy: new Types.ObjectId(),
  });

  await quiz.validate();

  assert.equal(quiz.title, "Sample quiz");
  assert.equal(quiz.isPublished, false);
  assert.equal(quiz.description, undefined);
});

test("allows an explicitly published quiz and description", async () => {
  const quiz = new QuizModel({
    title: "Published quiz",
    description: "Quiz description",
    createdBy: new Types.ObjectId(),
    isPublished: true,
  });

  await quiz.validate();

  assert.equal(quiz.isPublished, true);
  assert.equal(quiz.description, "Quiz description");
});

test("requires a title and creator", async () => {
  await assert.rejects(new QuizModel({}).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.title);
    assert.ok(error.errors.createdBy);
    return true;
  });
});
