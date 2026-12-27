import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError, Types } from "mongoose";
import { AttemptModel } from "./attempt.model.js";

function makeAttempt(
  options: {
    includeSnapshot?: boolean;
    includeUser?: boolean;
    includeSession?: boolean;
  } = {},
) {
  const questionId = new Types.ObjectId();
  const optionId = new Types.ObjectId();

  return new AttemptModel({
    ...(options.includeSession !== false && { session: new Types.ObjectId() }),
    ...(options.includeUser !== false && { user: new Types.ObjectId() }),
    quiz: new Types.ObjectId(),
    answers: [
      {
        question: questionId,
        ...(options.includeSnapshot !== false && {
          questionSnapshot: {
            text: "Sample question",
            options: [{ optionId, text: "Sample option" }],
            correctAnswer: optionId,
          },
        }),
        selectedOption: optionId,
        isCorrect: true,
      },
    ],
    correctAnswers: 1,
    totalQuestions: 1,
    percentage: 100,
  });
}

test("validates an attempt with a question snapshot without a live question", async () => {
  await makeAttempt().validate();
});

test("requires a question snapshot for each answer", async () => {
  await assert.rejects(makeAttempt({ includeSnapshot: false }).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors["answers.0.questionSnapshot"]);
    return true;
  });
});

test("requires an authenticated user to persist an attempt", async () => {
  await assert.rejects(makeAttempt({ includeUser: false }).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.user);
    return true;
  });
});

test("requires a source session for an attempt", async () => {
  await assert.rejects(makeAttempt({ includeSession: false }).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.session);
    return true;
  });
});
