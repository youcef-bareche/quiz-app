import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError, Types } from "mongoose";
import { QuizSessionModel } from "./quiz-session.model.js";

test("validates an anonymous session with question and option snapshots", async () => {
  const optionId = new Types.ObjectId();
  const session = new QuizSessionModel({
    quiz: new Types.ObjectId(),
    questions: [{
      questionId: new Types.ObjectId(),
      order: 0,
      text: "Sample question",
      options: [{ optionId, text: "Sample option" }],
      correctAnswer: optionId,
    }],
  });

  await session.validate();
  assert.equal(session.status, "in_progress");
  assert.equal(session.answers.length, 0);
  assert.equal(session.currentQuestionIndex, 0);
  assert.equal(session.selectedOptions.length, 0);
  assert.equal(session.completedAt, null);
  assert.ok(session.startedAt instanceof Date);
});

test("requires the correct answer to be part of the snapshotted options", async () => {
  const session = new QuizSessionModel({
    quiz: new Types.ObjectId(),
    questions: [{
      questionId: new Types.ObjectId(),
      order: 0,
      text: "Sample question",
      options: [{ optionId: new Types.ObjectId(), text: "Sample option" }],
      correctAnswer: new Types.ObjectId(),
    }],
  });

  await assert.rejects(session.validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    return true;
  });
});
