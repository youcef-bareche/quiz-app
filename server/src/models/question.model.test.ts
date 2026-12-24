import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError, Types } from "mongoose";
import { QuestionModel } from "./question.model.js";

function makeQuestion(optionCount: number, correctAnswerExists = true) {
  const options = Array.from({ length: optionCount }, (_, index) => ({
    _id: new Types.ObjectId(),
    text: `Option ${index + 1}`,
  }));
  const correctAnswer = correctAnswerExists
    ? options[0]._id
    : new Types.ObjectId();

  return new QuestionModel({
    text: "Sample question",
    options,
    correctAnswer,
  });
}

test("accepts a question with 3 valid options", async () => {
  await makeQuestion(3).validate();
});

test("accepts a question with 5 valid options", async () => {
  await makeQuestion(5).validate();
});

test("rejects a question with 2 options", async () => {
  await assert.rejects(makeQuestion(2).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.options);
    return true;
  });
});

test("rejects a question with 6 options", async () => {
  await assert.rejects(makeQuestion(6).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.options);
    return true;
  });
});

test("rejects a correct answer that does not exist in the options", async () => {
  await assert.rejects(makeQuestion(3, false).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.correctAnswer);
    return true;
  });
});
