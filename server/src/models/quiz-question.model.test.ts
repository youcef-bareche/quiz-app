import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError, Types } from "mongoose";
import { QuizQuestionModel } from "./quiz-question.model.js";

function makeQuizQuestion(order?: number) {
  return new QuizQuestionModel({
    quizId: new Types.ObjectId(),
    questionId: new Types.ObjectId(),
    ...(order !== undefined && { order }),
  });
}

test("validates a question association with a non-negative integer order", async () => {
  await makeQuizQuestion(0).validate();
  await makeQuizQuestion(3).validate();
});

test("requires an order", async () => {
  await assert.rejects(makeQuizQuestion().validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.order);
    return true;
  });
});

test("rejects negative and fractional orders", async () => {
  for (const order of [-1, 1.5]) {
    await assert.rejects(makeQuizQuestion(order).validate(), (error: unknown) => {
      assert.ok(error instanceof MongooseError.ValidationError);
      assert.ok(error.errors.order);
      return true;
    });
  }
});

test("defines unique question and order constraints per quiz", () => {
  const indexes = QuizQuestionModel.schema.indexes();

  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.quizId === 1 && fields.questionId === 1 && options.unique === true,
    ),
  );
  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.quizId === 1 && fields.order === 1 && options.unique === true,
    ),
  );
});
