import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { QuizModel } from "../models/quiz.model.js";
import { QuestionModel } from "../models/question.model.js";
import { quizRouter } from "./quiz.routes.js";

test("POST /quizzes creates an unpublished quiz with the placeholder creator", async () => {
  const originalSave = QuizModel.prototype.save;
  let savedQuiz: InstanceType<typeof QuizModel> | undefined;

  QuizModel.prototype.save = async function () {
    savedQuiz = this;
    return this;
  };

  const app = express();
  app.use(express.json());
  app.use("/api", quizRouter);
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/quizzes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Test quiz", description: "Test description" }),
    });

    assert.equal(response.status, 201);
    const responseBody = await response.json();
    assert.equal(responseBody.message, "Quiz created successfully");
    assert.equal(responseBody.quiz.title, "Test quiz");
    assert.equal(responseBody.quiz.description, "Test description");
    assert.equal(responseBody.quiz.createdBy, "000000000000000000000001");
    assert.equal(responseBody.quiz.isPublished, false);
    assert.equal(savedQuiz?.title, "Test quiz");
    assert.equal(savedQuiz?.description, "Test description");
    assert.equal(savedQuiz?.createdBy.toString(), "000000000000000000000001");
    assert.equal(savedQuiz?.isPublished, false);
  } finally {
    QuizModel.prototype.save = originalSave;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /questions creates a standalone question using the correct option index", async () => {
  const originalQuestionSave = QuestionModel.prototype.save;
  let savedQuestion: InstanceType<typeof QuestionModel> | undefined;

  QuestionModel.prototype.save = async function () {
    savedQuestion = this;
    return this;
  };

  const app = express();
  app.use(express.json());
  app.use("/api", quizRouter);
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/questions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Which option is correct?",
        options: ["First", "Second", "Third"],
        correctAnswer: 1,
      }),
    });

    assert.equal(response.status, 201);
    const responseBody = await response.json();
    assert.equal(responseBody.message, "Question created successfully");
    assert.equal(responseBody.question.text, "Which option is correct?");
    assert.equal(savedQuestion?.text, "Which option is correct?");
    assert.equal(savedQuestion?.options.length, 3);
    assert.equal(
      savedQuestion?.correctAnswer.toString(),
      savedQuestion?.options[1]._id.toString(),
    );

    const invalidResponse = await fetch(`http://127.0.0.1:${address.port}/api/questions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Which option is correct?",
        options: ["First", "Second", "Third"],
        correctAnswer: 3,
      }),
    });
    assert.equal(invalidResponse.status, 400);
  } finally {
    QuestionModel.prototype.save = originalQuestionSave;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
