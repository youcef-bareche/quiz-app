import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { QuizModel } from "../models/quiz.model.js";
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
