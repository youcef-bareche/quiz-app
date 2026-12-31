import assert from "node:assert/strict";
import test, { after } from "node:test";
import express, { type ErrorRequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { QuizModel } from "../models/quiz.model.js";
import { QuestionModel } from "../models/question.model.js";
import { QuizQuestionModel } from "../models/quiz-question.model.js";
import { QuizSessionModel } from "../models/quiz-session.model.js";
import { AttemptModel } from "../models/attempt.model.js";
import { UserModel } from "../models/user.model.js";
import { quizRouter } from "./quiz.routes.js";

const originalJwtSecret = process.env.JWT_SECRET;
const testJwtSecret = "quiz-routes-test-secret-that-is-32chars";
const adminUser = new UserModel({
  username: "test-admin",
  email: "test-admin@example.com",
  password: "not-used",
  isAdmin: true,
});
const originalUserFindById = UserModel.findById;
process.env.JWT_SECRET = testJwtSecret;

Object.defineProperty(UserModel, "findById", {
  configurable: true,
  writable: true,
  value: () => ({
    select: () => ({ exec: async () => adminUser }),
  }),
});

after(() => {
  UserModel.findById = originalUserFindById;
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

const adminToken = jwt.sign({ sub: adminUser.id }, testJwtSecret);

function makeAdminApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (req.header("x-test-anonymous") !== "true") {
      req.headers.authorization = `Bearer ${adminToken}`;
    }
    next();
  });
  app.use("/api", quizRouter);
  const testErrorHandler: ErrorRequestHandler = (_error, _req, res, _next) => {
    res.sendStatus(500);
  };
  app.use(testErrorHandler);
  return app;
}

test("GET /attempts/me requires authentication and returns the user's attempts newest first", async () => {
  const originalAttemptFind = AttemptModel.find;
  const olderQuizId = new Types.ObjectId();
  const newerQuizId = new Types.ObjectId();
  const otherQuizId = new Types.ObjectId();
  const otherUserId = new Types.ObjectId();
  const olderDate = new Date("2025-01-01T10:00:00.000Z");
  const newerDate = new Date("2025-02-01T10:00:00.000Z");
  const attempts = [
    {
      user: new Types.ObjectId(adminUser.id),
      quiz: olderQuizId,
      correctAnswers: 2,
      totalQuestions: 5,
      percentage: 40,
      creationDate: olderDate,
    },
    {
      user: new Types.ObjectId(otherUserId),
      quiz: otherQuizId,
      correctAnswers: 9,
      totalQuestions: 10,
      percentage: 90,
      creationDate: new Date("2025-03-01T10:00:00.000Z"),
    },
    {
      user: new Types.ObjectId(adminUser.id),
      quiz: newerQuizId,
      correctAnswers: 4,
      totalQuestions: 4,
      percentage: 100,
      creationDate: newerDate,
    },
  ];
  let queriedUserId: string | undefined;
  let sortOptions: { creationDate: number } | undefined;
  let selection: string | undefined;
  let noAttempts = false;

  Object.defineProperty(AttemptModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      where: (field: string, userId: Types.ObjectId) => {
        assert.equal(field, "user");
        queriedUserId = userId.toString();
        return {
          sort: (options: { creationDate: number }) => {
            sortOptions = options;
            return {
              select: (fields: string) => {
                selection = fields;
                return {
                  exec: async () => noAttempts
                    ? []
                    : attempts
                      .filter((attempt) => attempt.user.equals(userId))
                      .sort((first, second) =>
                        second.creationDate.getTime() - first.creationDate.getTime()
                      ),
                };
              },
            };
          },
        };
      },
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/attempts/me`;

    const unauthorizedResponse = await fetch(url, {
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(unauthorizedResponse.status, 401);
    assert.equal(queriedUserId, undefined);

    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [
      {
        quizId: newerQuizId.toString(),
        score: 4,
        totalQuestions: 4,
        percentage: 100,
        creationDate: newerDate.toISOString(),
      },
      {
        quizId: olderQuizId.toString(),
        score: 2,
        totalQuestions: 5,
        percentage: 40,
        creationDate: olderDate.toISOString(),
      },
    ]);
    assert.equal(queriedUserId, adminUser.id);
    assert.deepEqual(sortOptions, { creationDate: -1 });
    assert.equal(
      selection,
      "quiz correctAnswers totalQuestions percentage creationDate -_id",
    );

    noAttempts = true;
    const emptyResponse = await fetch(url);
    assert.equal(emptyResponse.status, 200);
    assert.deepEqual(await emptyResponse.json(), []);
  } finally {
    AttemptModel.find = originalAttemptFind;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /attempts/:attemptId validates IDs and returns full details only to the owner", async () => {
  const originalAttemptFindOne = AttemptModel.findOne;
  const ownedAttemptId = new Types.ObjectId().toString();
  const foreignAttemptId = new Types.ObjectId().toString();
  const missingAttemptId = new Types.ObjectId().toString();
  const otherUserId = new Types.ObjectId();
  const questionId = new Types.ObjectId();
  const optionId = new Types.ObjectId();
  const creationDate = new Date("2025-03-01T10:00:00.000Z");
  const currentQuestion = {
    text: "Question snapshot",
    options: [{ optionId, text: "Option snapshot" }],
    correctAnswer: optionId,
  };
  const makeAttempt = (attemptId: string, userId: Types.ObjectId) => {
    const attempt = new AttemptModel({
      _id: attemptId,
      session: new Types.ObjectId(),
      user: userId,
      quiz: new Types.ObjectId(),
      answers: [
        {
          question: questionId,
          questionSnapshot: {
            text: currentQuestion.text,
            options: currentQuestion.options.map((option) => ({ ...option })),
            correctAnswer: currentQuestion.correctAnswer,
          },
          selectedOption: optionId,
          isCorrect: true,
        },
      ],
      correctAnswers: 1,
      totalQuestions: 1,
      percentage: 100,
    });
    attempt.set("creationDate", creationDate);
    return attempt;
  };
  const ownedAttempt = makeAttempt(
    ownedAttemptId,
    new Types.ObjectId(adminUser.id),
  );
  currentQuestion.text = "Edited question text";
  currentQuestion.options[0].text = "Edited option text";
  const foreignAttempt = makeAttempt(foreignAttemptId, otherUserId);
  const attempts = new Map([
    [ownedAttemptId, ownedAttempt],
    [foreignAttemptId, foreignAttempt],
  ]);
  const queriedAttemptFilters: { attemptId: string; userId: string }[] = [];

  Object.defineProperty(AttemptModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => ({
      where: (idField: string, attemptId: string) => {
        assert.equal(idField, "_id");
        return {
          where: (userField: string, userId: Types.ObjectId) => {
            assert.equal(userField, "user");
            queriedAttemptFilters.push({
              attemptId,
              userId: userId.toString(),
            });
            return {
              select: (fields: string) => {
                assert.equal(
                  fields,
                  "quiz correctAnswers totalQuestions percentage creationDate answers",
                );
                return {
                  exec: async () => {
                    const attempt = attempts.get(attemptId);
                    return attempt?.user.equals(userId) ? attempt : null;
                  },
                };
              },
            };
          },
        };
      },
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/attempts`;

    const unauthorizedResponse = await fetch(`${url}/${ownedAttemptId}`, {
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(unauthorizedResponse.status, 401);
    assert.deepEqual(queriedAttemptFilters, []);

    const invalidIdResponse = await fetch(`${url}/not-an-object-id`);
    assert.equal(invalidIdResponse.status, 400);
    assert.deepEqual(queriedAttemptFilters, []);

    const missingAttemptResponse = await fetch(`${url}/${missingAttemptId}`);
    assert.equal(missingAttemptResponse.status, 404);

    const foreignAttemptResponse = await fetch(`${url}/${foreignAttemptId}`);
    assert.equal(foreignAttemptResponse.status, 404);

    const response = await fetch(`${url}/${ownedAttemptId}`);
    assert.equal(response.status, 200);
    const responseBody = await response.json() as {
      attemptId: string;
      quizId: string;
      score: number;
      totalQuestions: number;
      percentage: number;
      creationDate: string;
      answers: {
        questionId: string;
        questionSnapshot: {
          text: string;
          options: { optionId: string; text: string }[];
          correctAnswer: string;
        };
        selectedOption: string;
        isCorrect: boolean;
      }[];
    };
    assert.equal(responseBody.attemptId, ownedAttemptId);
    assert.equal(responseBody.quizId, ownedAttempt.quiz.toString());
    assert.equal(responseBody.score, 1);
    assert.equal(responseBody.totalQuestions, 1);
    assert.equal(responseBody.percentage, 100);
    assert.equal(responseBody.creationDate, creationDate.toISOString());
    assert.deepEqual(responseBody.answers, [
      {
        questionId: questionId.toString(),
        questionSnapshot: {
          text: "Question snapshot",
          options: [{ optionId: optionId.toString(), text: "Option snapshot" }],
          correctAnswer: optionId.toString(),
        },
        selectedOption: optionId.toString(),
        isCorrect: true,
      },
    ]);
    assert.deepEqual(queriedAttemptFilters, [
      { attemptId: missingAttemptId, userId: adminUser.id },
      { attemptId: foreignAttemptId, userId: adminUser.id },
      { attemptId: ownedAttemptId, userId: adminUser.id },
    ]);
  } finally {
    AttemptModel.findOne = originalAttemptFindOne;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /quizzes returns published quizzes", async () => {
  const originalFind = QuizModel.find;
  const publishedQuizzes = [
    new QuizModel({
      title: "Published quiz",
      createdBy: new Types.ObjectId(),
      isPublished: true,
    }),
  ];
  let queryFilter: Record<string, unknown> | undefined;

  Object.defineProperty(QuizModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      queryFilter = filter;
      return { exec: async () => publishedQuizzes };
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/quizzes`);

    assert.equal(response.status, 200);
    const responseBody = await response.json();
    assert.equal(responseBody.length, 1);
    assert.equal(responseBody[0].title, "Published quiz");
    assert.equal(responseBody[0].isPublished, true);
    assert.deepEqual(queryFilter, { isPublished: true });
  } finally {
    QuizModel.find = originalFind;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /quizzes/admin requires an admin and returns published and draft quizzes", async () => {
  const originalFind = QuizModel.find;
  const originalFindById = UserModel.findById;
  const originalQuestionAggregate = QuizQuestionModel.aggregate;
  const recentQuiz = new QuizModel({
    title: "Recent draft",
    createdBy: new Types.ObjectId(),
    isPublished: false,
  });
  recentQuiz.set("creationDate", new Date("2025-02-01T10:00:00.000Z"));
  const olderQuiz = new QuizModel({
    title: "Older published quiz",
    createdBy: new Types.ObjectId(),
    isPublished: true,
  });
  olderQuiz.set("creationDate", new Date("2025-01-01T10:00:00.000Z"));
  let queryFilter: Record<string, unknown> | undefined;
  let sortOptions: Record<string, number> | undefined;

  Object.defineProperty(QuizModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => ({
      sort: (options: Record<string, number>) => {
        queryFilter = filter;
        sortOptions = options;
        return { exec: async () => [recentQuiz, olderQuiz] };
      },
    }),
  });
  QuizQuestionModel.aggregate = (() => ({
    exec: async () => [{ _id: recentQuiz._id, count: 2 }],
  })) as typeof QuizQuestionModel.aggregate;

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/admin`;

    const anonymousResponse = await fetch(url, {
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(anonymousResponse.status, 401);

    const adminResponse = await fetch(url);
    assert.equal(adminResponse.status, 200);
    const responseBody = await adminResponse.json();
    assert.deepEqual(
      responseBody.map((quiz: {
        title: string;
        isPublished: boolean;
        questionCount: number;
      }) => [
        quiz.title,
        quiz.isPublished,
        quiz.questionCount,
      ]),
      [
        ["Recent draft", false, 2],
        ["Older published quiz", true, 0],
      ],
    );
    assert.deepEqual(queryFilter, {});
    assert.deepEqual(sortOptions, { creationDate: -1 });

    const regularUser = new UserModel({
      username: "test-user",
      email: "test-user@example.com",
      password: "not-used",
      isAdmin: false,
    });
    Object.defineProperty(UserModel, "findById", {
      configurable: true,
      writable: true,
      value: () => ({
        select: () => ({ exec: async () => regularUser }),
      }),
    });
    const regularUserResponse = await fetch(url);
    assert.equal(regularUserResponse.status, 403);
  } finally {
    QuizModel.find = originalFind;
    UserModel.findById = originalFindById;
    QuizQuestionModel.aggregate = originalQuestionAggregate;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /quizzes/:quizId returns published quizzes only", async () => {
  const originalFindOne = QuizModel.findOne;
  const originalQuizQuestionFind = QuizQuestionModel.find;
  const originalQuestionFind = QuestionModel.find;
  const quiz = new QuizModel({
    title: "Quiz by ID",
    createdBy: new Types.ObjectId(),
    isPublished: true,
  });
  const assignments = [
    new QuizQuestionModel({
      quizId: quiz._id,
      questionId: new Types.ObjectId("507f1f77bcf86cd799439014"),
      order: 2,
    }),
    new QuizQuestionModel({
      quizId: quiz._id,
      questionId: new Types.ObjectId("507f1f77bcf86cd799439013"),
      order: 0,
    }),
  ];
  const questions = [
    new QuestionModel({
      _id: "507f1f77bcf86cd799439014",
      text: "Later question",
      options: ["A", "B", "C"].map((text) => ({ text })),
      correctAnswer: new Types.ObjectId(),
    }),
    new QuestionModel({
      _id: "507f1f77bcf86cd799439013",
      text: "First question",
      options: ["A", "B", "C"].map((text) => ({ text })),
      correctAnswer: new Types.ObjectId(),
    }),
  ];
  let quizToFind: InstanceType<typeof QuizModel> | null = quiz;
  let quizFilter: Record<string, unknown> | undefined;
  let assignmentFilter: Record<string, unknown> | undefined;
  let assignmentSort: Record<string, number> | undefined;
  let questionField: string | undefined;
  let questionIds: Types.ObjectId[] | undefined;
  let questionProjection: string | undefined;

  Object.defineProperty(QuizModel, "findOne", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      quizFilter = filter;
      return {
        exec: async () => quizToFind?.isPublished ? quizToFind : null,
      };
    },
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      assignmentFilter = filter;
      return {
        sort: (sort: Record<string, number>) => {
          assignmentSort = sort;
          return { exec: async () => [...assignments].sort((a, b) => a.order - b.order) };
        },
      };
    },
  });
  Object.defineProperty(QuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      where: (field: string) => ({
        in: (ids: Types.ObjectId[]) => {
          questionField = field;
          questionIds = ids;
          return {
            select: (projection: string) => {
              questionProjection = projection;
              return { exec: async () => questions };
            },
          };
        },
      }),
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/507f1f77bcf86cd799439011`;

    const response = await fetch(url);

    assert.equal(response.status, 200);
    const responseBody = await response.json();
    assert.equal(responseBody.quiz.title, "Quiz by ID");
    assert.deepEqual(
      responseBody.questions.map(({ text, order }: { text: string; order: number }) => ({
        text,
        order,
      })),
      [
        { text: "First question", order: 0 },
        { text: "Later question", order: 2 },
      ],
    );
    assert.ok(responseBody.questions.every(
      (question: Record<string, unknown>) => !("correctAnswer" in question),
    ));
    assert.deepEqual(quizFilter, {
      _id: "507f1f77bcf86cd799439011",
      isPublished: true,
    });
    assert.deepEqual(assignmentFilter, { quizId: "507f1f77bcf86cd799439011" });
    assert.deepEqual(assignmentSort, { order: 1 });
    assert.equal(questionProjection, "-correctAnswer");
    assert.equal(questionField, "_id");
    assert.deepEqual(
      questionIds,
      [...assignments]
        .sort((left, right) => left.order - right.order)
        .map(({ questionId }) => questionId),
    );

    quiz.isPublished = false;
    const unpublishedResponse = await fetch(url);
    assert.equal(unpublishedResponse.status, 404);
    assert.deepEqual(await unpublishedResponse.json(), { message: "Quiz not found" });

    quizToFind = null;
    const missingResponse = await fetch(url);
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { message: "Quiz not found" });
  } finally {
    QuizModel.findOne = originalFindOne;
    QuizQuestionModel.find = originalQuizQuestionFind;
    QuestionModel.find = originalQuestionFind;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quizzes creates an unpublished quiz with the authenticated admin as creator", async () => {
  const originalSave = QuizModel.prototype.save;
  let savedQuiz: InstanceType<typeof QuizModel> | undefined;

  QuizModel.prototype.save = async function () {
    savedQuiz = this;
    return this;
  };

  const app = makeAdminApp();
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
    assert.equal(responseBody.quiz.createdBy, adminUser.id);
    assert.equal(responseBody.quiz.isPublished, false);
    assert.equal(savedQuiz?.title, "Test quiz");
    assert.equal(savedQuiz?.description, "Test description");
    assert.equal(savedQuiz?.createdBy.toString(), adminUser.id);
    assert.equal(savedQuiz?.isPublished, false);
  } finally {
    QuizModel.prototype.save = originalSave;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("PUT /quizzes/:quizId updates title and description only", async () => {
  const originalFindById = QuizModel.findById;
  const originalSave = QuizModel.prototype.save;
  const quiz = new QuizModel({
    title: "Original title",
    description: "Original description",
    createdBy: new Types.ObjectId(),
    isPublished: true,
  });
  let quizToUpdate: InstanceType<typeof QuizModel> | null = quiz;
  let savedQuiz: InstanceType<typeof QuizModel> | undefined;

  Object.defineProperty(QuizModel, "findById", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => quizToUpdate }),
  });
  QuizModel.prototype.save = async function () {
    savedQuiz = this;
    return this;
  };

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/507f1f77bcf86cd799439011`;

    const response = await fetch(url, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: "Updated title",
        description: "Updated description",
      }),
    });

    assert.equal(response.status, 200);
    const responseBody = await response.json();
    assert.equal(responseBody.message, "Quiz updated successfully");
    assert.equal(responseBody.quiz.title, "Updated title");
    assert.equal(responseBody.quiz.description, "Updated description");
    assert.equal(responseBody.quiz.isPublished, true);
    assert.equal(savedQuiz?.title, "Updated title");
    assert.equal(savedQuiz?.description, "Updated description");
    assert.equal(savedQuiz?.isPublished, true);

    quizToUpdate = null;
    const missingResponse = await fetch(url, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Updated title" }),
    });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { message: "Quiz not found" });

    const invalidIdResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/quizzes/not-a-quiz-id`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Updated title" }),
      },
    );
    assert.equal(invalidIdResponse.status, 400);
    assert.deepEqual(await invalidIdResponse.json(), { message: "Invalid quiz ID" });
  } finally {
    QuizModel.findById = originalFindById;
    QuizModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("DELETE /quizzes/:quizId deletes a quiz or returns the appropriate error", async () => {
  const originalFindByIdAndDelete = QuizModel.findByIdAndDelete;
  const originalAssignmentDeleteMany = QuizQuestionModel.deleteMany;
  const quiz = new QuizModel({
    title: "Quiz to delete",
    createdBy: new Types.ObjectId(),
    isPublished: false,
  });
  let quizToDelete: InstanceType<typeof QuizModel> | null = quiz;
  let requestedId: string | undefined;
  let assignmentDeleteFilter: Record<string, unknown> | undefined;

  Object.defineProperty(QuizModel, "findByIdAndDelete", {
    configurable: true,
    writable: true,
    value: (id: string) => {
      requestedId = id;
      return { exec: async () => quizToDelete };
    },
  });
  Object.defineProperty(QuizQuestionModel, "deleteMany", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      assignmentDeleteFilter = filter;
      return { exec: async () => ({ deletedCount: 2 }) };
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/507f1f77bcf86cd799439011`;

    const response = await fetch(url, { method: "DELETE" });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: "Quiz deleted successfully",
    });
    assert.equal(requestedId, "507f1f77bcf86cd799439011");
    assert.deepEqual(assignmentDeleteFilter, {
      quizId: "507f1f77bcf86cd799439011",
    });

    quizToDelete = null;
    assignmentDeleteFilter = undefined;
    const missingResponse = await fetch(url, { method: "DELETE" });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { message: "Quiz not found" });
    assert.equal(assignmentDeleteFilter, undefined);

    const invalidIdResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/quizzes/not-a-quiz-id`,
      { method: "DELETE" },
    );
    assert.equal(invalidIdResponse.status, 400);
    assert.deepEqual(await invalidIdResponse.json(), { message: "Invalid quiz ID" });
  } finally {
    QuizModel.findByIdAndDelete = originalFindByIdAndDelete;
    QuizQuestionModel.deleteMany = originalAssignmentDeleteMany;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("PATCH /quizzes/:quizId/publication publishes and unpublishes a quiz", async () => {
  const originalFindById = QuizModel.findById;
  const originalSave = QuizModel.prototype.save;
  const originalQuestionExists = QuizQuestionModel.exists;
  const quiz = new QuizModel({
    title: "Quiz publication",
    createdBy: new Types.ObjectId(),
    isPublished: false,
  });
  let quizToUpdate: InstanceType<typeof QuizModel> | null = quiz;
  let hasQuestions = true;
  let saveCount = 0;

  Object.defineProperty(QuizModel, "findById", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => quizToUpdate }),
  });
  QuizModel.prototype.save = async function () {
    saveCount += 1;
    return this;
  };
  Object.defineProperty(QuizQuestionModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => hasQuestions,
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/507f1f77bcf86cd799439011/publication`;

    const publishResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: true }),
    });
    assert.equal(publishResponse.status, 200);
    const publishedBody = await publishResponse.json();
    assert.equal(publishedBody.message, "Quiz published successfully");
    assert.equal(publishedBody.quiz.isPublished, true);
    assert.equal(quiz.isPublished, true);
    assert.equal(quiz.title, "Quiz publication");

    const unpublishResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: false }),
    });
    assert.equal(unpublishResponse.status, 200);
    const unpublishedBody = await unpublishResponse.json();
    assert.equal(unpublishedBody.message, "Quiz unpublished successfully");
    assert.equal(unpublishedBody.quiz.isPublished, false);
    assert.equal(quiz.isPublished, false);
    assert.equal(saveCount, 2);

    hasQuestions = false;
    const emptyQuizPublishResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: true }),
    });
    assert.equal(emptyQuizPublishResponse.status, 400);
    assert.deepEqual(await emptyQuizPublishResponse.json(), {
      message: "A quiz must have at least one question before it can be published",
    });
    assert.equal(quiz.isPublished, false);
    assert.equal(saveCount, 2);

    const invalidBodyResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: "true" }),
    });
    assert.equal(invalidBodyResponse.status, 400);

    const invalidIdResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/quizzes/not-a-quiz-id/publication`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPublished: true }),
      },
    );
    assert.equal(invalidIdResponse.status, 400);
    assert.deepEqual(await invalidIdResponse.json(), { message: "Invalid quiz ID" });

    quizToUpdate = null;
    const missingResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublished: true }),
    });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { message: "Quiz not found" });
  } finally {
    QuizModel.findById = originalFindById;
    QuizModel.prototype.save = originalSave;
    QuizQuestionModel.exists = originalQuestionExists;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quizzes/:quizId/questions assigns a question and shifts later orders", async () => {
  const originalQuizExists = QuizModel.exists;
  const originalQuestionExists = QuestionModel.exists;
  const originalFindOne = QuizQuestionModel.findOne;
  const originalFind = QuizQuestionModel.find;
  const originalSave = QuizQuestionModel.prototype.save;

  const quizId = "507f1f77bcf86cd799439011";
  const questionId = "507f1f77bcf86cd799439012";
  const assignments = [
    new QuizQuestionModel({
      quizId,
      questionId: new Types.ObjectId(),
      order: 2,
    }),
    new QuizQuestionModel({
      quizId,
      questionId: new Types.ObjectId(),
      order: 1,
    }),
  ];
  const existingAssignmentIds = new Set(assignments);
  let quizExists = true;
  let questionExists = true;
  let alreadyAssigned = false;
  const savedAssignments: InstanceType<typeof QuizQuestionModel>[] = [];

  Object.defineProperty(QuizModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => quizExists,
  });
  Object.defineProperty(QuestionModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => questionExists,
  });
  Object.defineProperty(QuizQuestionModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => alreadyAssigned ? assignments[0] : null }),
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      sort: () => ({ exec: async () => assignments }),
    }),
  });
  QuizQuestionModel.prototype.save = async function () {
    savedAssignments.push(this);
    return this;
  };

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/questions`;
    const requestOptions = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId, order: 1 }),
    };

    const response = await fetch(url, requestOptions);
    assert.equal(response.status, 201);
    const responseBody = await response.json();
    assert.equal(responseBody.message, "Question assigned to quiz successfully");
    assert.equal(responseBody.quizQuestion.questionId, questionId);
    assert.equal(responseBody.quizQuestion.order, 1);
    assert.deepEqual(assignments.map((assignment) => assignment.order), [3, 2]);
    assert.equal(savedAssignments.filter((assignment) =>
      existingAssignmentIds.has(assignment)
    ).length, 2);

    alreadyAssigned = true;
    const duplicateResponse = await fetch(url, requestOptions);
    assert.equal(duplicateResponse.status, 409);

    quizExists = false;
    const missingQuizResponse = await fetch(url, requestOptions);
    assert.equal(missingQuizResponse.status, 404);
    assert.deepEqual(await missingQuizResponse.json(), { message: "Quiz not found" });

    quizExists = true;
    questionExists = false;
    const missingQuestionResponse = await fetch(url, requestOptions);
    assert.equal(missingQuestionResponse.status, 404);
    assert.deepEqual(await missingQuestionResponse.json(), { message: "Question not found" });

    questionExists = true;
    const invalidOrderResponse = await fetch(url, {
      ...requestOptions,
      body: JSON.stringify({ questionId, order: -1 }),
    });
    assert.equal(invalidOrderResponse.status, 400);

    const fractionalOrderResponse = await fetch(url, {
      ...requestOptions,
      body: JSON.stringify({ questionId, order: 1.5 }),
    });
    assert.equal(fractionalOrderResponse.status, 400);

    alreadyAssigned = false;
    const savesBeforeOutOfRangeRequest = savedAssignments.length;
    const outOfRangeResponse = await fetch(url, {
      ...requestOptions,
      body: JSON.stringify({ questionId, order: 3 }),
    });
    assert.equal(outOfRangeResponse.status, 400);
    assert.equal(savedAssignments.length, savesBeforeOutOfRangeRequest);
  } finally {
    QuizModel.exists = originalQuizExists;
    QuestionModel.exists = originalQuestionExists;
    QuizQuestionModel.findOne = originalFindOne;
    QuizQuestionModel.find = originalFind;
    QuizQuestionModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /quizzes/:quizId/questions returns assigned questions in their quiz order", async () => {
  const originalQuizExists = QuizModel.exists;
  const originalAssignmentFind = QuizQuestionModel.find;
  const originalQuestionFind = QuestionModel.find;
  const quizId = "507f1f77bcf86cd799439011";
  const firstQuestion = new QuestionModel({
    _id: "507f1f77bcf86cd799439021",
    text: "First assigned question",
    options: ["A", "B", "C"].map((text) => ({ text })),
  });
  const secondQuestion = new QuestionModel({
    _id: "507f1f77bcf86cd799439022",
    text: "Second assigned question",
    options: ["D", "E", "F"].map((text) => ({ text })),
  });
  const assignments = [
    new QuizQuestionModel({
      quizId,
      questionId: secondQuestion._id,
      order: 1,
    }),
    new QuizQuestionModel({
      quizId,
      questionId: firstQuestion._id,
      order: 0,
    }),
  ];
  let quizExists = true;
  let requestedFields: string | undefined;

  Object.defineProperty(QuizModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => quizExists,
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      sort: (options: Record<string, number>) => {
        assert.deepEqual(options, { order: 1 });
        return {
          exec: async () => [...assignments].sort(
            (left, right) => left.order - right.order,
          ),
        };
      },
    }),
  });
  Object.defineProperty(QuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      where: (field: string) => {
        assert.equal(field, "_id");
        return {
          in: () => ({
            select: (fields: string) => {
              requestedFields = fields;
              return {
                exec: async () => [secondQuestion, firstQuestion],
              };
            },
          }),
        };
      },
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/questions`;

    const anonymousResponse = await fetch(url, {
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(anonymousResponse.status, 401);

    const response = await fetch(url);
    assert.equal(response.status, 200);
    const questions = await response.json();
    assert.deepEqual(
      questions.map((question: { text: string; order: number }) => [
        question.text,
        question.order,
      ]),
      [
        ["First assigned question", 0],
        ["Second assigned question", 1],
      ],
    );
    assert.equal(requestedFields, "-correctAnswer");

    quizExists = false;
    const missingQuizResponse = await fetch(url);
    assert.equal(missingQuizResponse.status, 404);
    assert.deepEqual(await missingQuizResponse.json(), { message: "Quiz not found" });
  } finally {
    QuizModel.exists = originalQuizExists;
    QuizQuestionModel.find = originalAssignmentFind;
    QuestionModel.find = originalQuestionFind;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quizzes/:quizId/questions/batch appends a set of unique questions", async () => {
  const originalQuizExists = QuizModel.exists;
  const originalQuestionFind = QuestionModel.find;
  const originalAssignmentFind = QuizQuestionModel.find;
  const originalInsertMany = QuizQuestionModel.insertMany;
  const quizId = "507f1f77bcf86cd799439011";
  const alreadyAssignedId = "507f1f77bcf86cd799439031";
  const firstNewQuestionId = "507f1f77bcf86cd799439032";
  const secondNewQuestionId = "507f1f77bcf86cd799439033";
  const currentAssignments = [
    new QuizQuestionModel({
      quizId,
      questionId: alreadyAssignedId,
      order: 0,
    }),
  ];
  const availableQuestions = [
    new QuestionModel({ _id: alreadyAssignedId }),
    new QuestionModel({ _id: firstNewQuestionId }),
    new QuestionModel({ _id: secondNewQuestionId }),
  ];
  let quizExists = true;
  let foundAllQuestions = true;
  const insertedAssignments: Record<string, unknown>[] = [];

  Object.defineProperty(QuizModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => quizExists,
  });
  Object.defineProperty(QuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      where: (field: string) => {
        assert.equal(field, "_id");
        return {
          in: (ids: string[]) => ({
            select: (fields: string) => {
              assert.equal(fields, "_id");
              return {
                exec: async () => {
                  const requestedQuestions = availableQuestions.filter(
                    (question) =>
                      ids.some(
                        (id) =>
                          id.toLowerCase() === question._id.toString().toLowerCase(),
                      ),
                  );
                  return foundAllQuestions
                    ? requestedQuestions
                    : requestedQuestions.slice(0, 1);
                },
              };
            },
          }),
        };
      },
    }),
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => currentAssignments }),
  });
  Object.defineProperty(QuizQuestionModel, "insertMany", {
    configurable: true,
    writable: true,
    value: async (documents: Record<string, unknown>[]) => {
      insertedAssignments.push(...documents);
      return documents.map((document) => new QuizQuestionModel(document));
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/questions/batch`;
    const request = (questionIds: string[]) =>
      fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionIds }),
      });

    const response = await request([firstNewQuestionId, secondNewQuestionId]);
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.quizQuestions.length, 2);
    assert.deepEqual(
      insertedAssignments.map(({ questionId, order }) => [questionId, order]),
      [
        [firstNewQuestionId, 1],
        [secondNewQuestionId, 2],
      ],
    );
    assert.equal(currentAssignments[0].order, 0);

    const duplicateResponse = await request([alreadyAssignedId]);
    assert.equal(duplicateResponse.status, 409);
    assert.equal(insertedAssignments.length, 2);
    const caseInsensitiveDuplicateResponse = await request([
      alreadyAssignedId.toUpperCase(),
    ]);
    assert.equal(caseInsensitiveDuplicateResponse.status, 409);
    assert.equal(insertedAssignments.length, 2);

    const repeatedIdResponse = await request([
      firstNewQuestionId,
      firstNewQuestionId.toUpperCase(),
    ]);
    assert.equal(repeatedIdResponse.status, 400);
    const emptySelectionResponse = await request([]);
    assert.equal(emptySelectionResponse.status, 400);

    foundAllQuestions = false;
    const missingQuestionResponse = await request([
      firstNewQuestionId,
      secondNewQuestionId,
    ]);
    assert.equal(missingQuestionResponse.status, 404);
    assert.equal(insertedAssignments.length, 2);

    quizExists = false;
    const missingQuizResponse = await request([firstNewQuestionId]);
    assert.equal(missingQuizResponse.status, 404);
    assert.equal(insertedAssignments.length, 2);
  } finally {
    QuizModel.exists = originalQuizExists;
    QuestionModel.find = originalQuestionFind;
    QuizQuestionModel.find = originalAssignmentFind;
    QuizQuestionModel.insertMany = originalInsertMany;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("DELETE /quizzes/:quizId/questions/:questionId removes only the quiz assignment", async () => {
  const originalQuizExists = QuizModel.exists;
  const originalFindOneAndDelete = QuizQuestionModel.findOneAndDelete;
  const originalFind = QuizQuestionModel.find;
  const originalAssignmentSave = QuizQuestionModel.prototype.save;
  const originalQuestionFindByIdAndDelete = QuestionModel.findByIdAndDelete;
  const quizId = "507f1f77bcf86cd799439011";
  const questionId = "507f1f77bcf86cd799439012";
  const assignment = new QuizQuestionModel({
    quizId,
    questionId,
    order: 1,
  });
  const assignmentsAfterRemovedOrder = [
    new QuizQuestionModel({
      quizId,
      questionId: new Types.ObjectId(),
      order: 2,
    }),
    new QuizQuestionModel({
      quizId,
      questionId: new Types.ObjectId(),
      order: 3,
    }),
  ];
  const assignmentsToShift = new Set(assignmentsAfterRemovedOrder);
  const savedAssignments: InstanceType<typeof QuizQuestionModel>[] = [];
  let shiftFilter: Record<string, unknown> | undefined;
  let shiftSort: Record<string, number> | undefined;
  let findAssignmentCalled = false;
  let assignmentExists = true;
  let quizExists = true;
  let questionDeleteCalled = false;

  let assignmentFilter: Record<string, unknown> | undefined;

  Object.defineProperty(QuizModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => quizExists,
  });
  Object.defineProperty(QuizQuestionModel, "findOneAndDelete", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      assignmentFilter = filter;
      return { exec: async () => assignmentExists ? assignment : null };
    },
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      findAssignmentCalled = true;
      shiftFilter = filter;
      return {
        sort: (sort: Record<string, number>) => {
          shiftSort = sort;
          return { exec: async () => assignmentsAfterRemovedOrder };
        },
      };
    },
  });
  QuizQuestionModel.prototype.save = async function () {
    savedAssignments.push(this);
    return this;
  };
  Object.defineProperty(QuestionModel, "findByIdAndDelete", {
    configurable: true,
    writable: true,
    value: async () => {
      questionDeleteCalled = true;
      return null;
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/questions/${questionId}`;

    const response = await fetch(url, { method: "DELETE" });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: "Question removed from quiz successfully",
    });
    assert.deepEqual(assignmentFilter, { quizId, questionId });
    assert.deepEqual(shiftFilter, { quizId, order: { $gt: 1 } });
    assert.deepEqual(shiftSort, { order: 1 });
    assert.deepEqual(
      assignmentsAfterRemovedOrder.map(({ order }) => order),
      [1, 2],
    );
    assert.equal(savedAssignments.filter((saved) =>
      assignmentsToShift.has(saved)
    ).length, 2);
    assert.equal(questionDeleteCalled, false);

    assignmentExists = false;
    findAssignmentCalled = false;
    const missingAssignmentResponse = await fetch(url, { method: "DELETE" });
    assert.equal(missingAssignmentResponse.status, 404);
    assert.deepEqual(await missingAssignmentResponse.json(), {
      message: "Question is not assigned to this quiz",
    });
    assert.equal(findAssignmentCalled, false);

    quizExists = false;
    const missingQuizResponse = await fetch(url, { method: "DELETE" });
    assert.equal(missingQuizResponse.status, 404);
    assert.deepEqual(await missingQuizResponse.json(), { message: "Quiz not found" });

    const invalidIdResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/quizzes/invalid/questions/${questionId}`,
      { method: "DELETE" },
    );
    assert.equal(invalidIdResponse.status, 400);
  } finally {
    QuizModel.exists = originalQuizExists;
    QuizQuestionModel.findOneAndDelete = originalFindOneAndDelete;
    QuizQuestionModel.find = originalFind;
    QuizQuestionModel.prototype.save = originalAssignmentSave;
    QuestionModel.findByIdAndDelete = originalQuestionFindByIdAndDelete;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("PATCH /quizzes/:quizId/questions/:questionId reorders the assignment", async () => {
  const originalQuizExists = QuizModel.exists;
  const originalFindOne = QuizQuestionModel.findOne;
  const originalFind = QuizQuestionModel.find;
  const originalSave = QuizQuestionModel.prototype.save;
  const quizId = "507f1f77bcf86cd799439011";
  const questionId = "507f1f77bcf86cd799439012";
  const assignments = Array.from({ length: 4 }, (_, order) =>
    new QuizQuestionModel({
      quizId,
      questionId: order === 3 ? questionId : new Types.ObjectId(),
      order,
    })
  );
  const storedTargetAssignment = assignments[3];
  const targetAssignment = new QuizQuestionModel({
    _id: storedTargetAssignment._id,
    quizId,
    questionId,
    order: storedTargetAssignment.order,
  });
  let quizExists = true;
  let assignmentExists = true;

  Object.defineProperty(QuizModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => quizExists,
  });
  Object.defineProperty(QuizQuestionModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => assignmentExists ? targetAssignment : null }),
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      sort: () => ({
        exec: async () => [...assignments].sort((left, right) => left.order - right.order),
      }),
    }),
  });
  QuizQuestionModel.prototype.save = async function () {
    const storedAssignment = assignments.find((item) =>
      item._id.equals(this._id)
    );
    if (storedAssignment) {
      storedAssignment.order = this.order;
    }
    assert.equal(
      new Set(assignments.map(({ order }) => order)).size,
      assignments.length,
      "assignment orders remain unique during reordering",
    );
    return this;
  };

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/questions/${questionId}`;

    const moveEarlierResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 1 }),
    });
    assert.equal(moveEarlierResponse.status, 200);
    const moveEarlierBody = await moveEarlierResponse.json();
    assert.equal(moveEarlierBody.message, "Question order updated successfully");
    assert.equal(moveEarlierBody.quizQuestion.order, 1);
    assert.deepEqual(assignments.map(({ order }) => order), [0, 2, 3, 1]);

    const moveLaterResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 3 }),
    });
    assert.equal(moveLaterResponse.status, 200);
    const moveLaterBody = await moveLaterResponse.json();
    assert.equal(moveLaterBody.quizQuestion.order, 3);
    assert.deepEqual(assignments.map(({ order }) => order), [0, 1, 2, 3]);

    const savesBeforeOutOfRangeRequest = assignments.map(({ order }) => order);
    const outOfRangeResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 4 }),
    });
    assert.equal(outOfRangeResponse.status, 400);
    assert.deepEqual(assignments.map(({ order }) => order), savesBeforeOutOfRangeRequest);

    const invalidOrderResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 1.5 }),
    });
    assert.equal(invalidOrderResponse.status, 400);

    assignmentExists = false;
    const missingAssignmentResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 1 }),
    });
    assert.equal(missingAssignmentResponse.status, 404);
    assert.deepEqual(await missingAssignmentResponse.json(), {
      message: "Question is not assigned to this quiz",
    });

    quizExists = false;
    const missingQuizResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: 1 }),
    });
    assert.equal(missingQuizResponse.status, 404);
    assert.deepEqual(await missingQuizResponse.json(), { message: "Quiz not found" });
  } finally {
    QuizModel.exists = originalQuizExists;
    QuizQuestionModel.findOne = originalFindOne;
    QuizQuestionModel.find = originalFind;
    QuizQuestionModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /questions requires an admin and returns questions with correct answers", async () => {
  const originalQuestionFind = QuestionModel.find;
  const question = new QuestionModel({
    _id: "507f1f77bcf86cd799439015",
    text: "Admin question",
    options: ["Correct", "Other", "Also other"].map((text) => ({ text })),
  });
  question.correctAnswer = question.options[0]._id;
  let queryFilter: Record<string, unknown> | undefined;
  let sortOptions: Record<string, number> | undefined;

  Object.defineProperty(QuestionModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => ({
      sort: (options: Record<string, number>) => {
        queryFilter = filter;
        sortOptions = options;
        return { exec: async () => [question] };
      },
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/questions`;

    const anonymousResponse = await fetch(url, {
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(anonymousResponse.status, 401);
    assert.equal(queryFilter, undefined);

    const adminResponse = await fetch(url);
    assert.equal(adminResponse.status, 200);
    const [responseQuestion] = await adminResponse.json();
    assert.equal(responseQuestion.text, "Admin question");
    assert.equal(responseQuestion.correctAnswer, question.options[0]._id.toString());
    assert.deepEqual(queryFilter, {});
    assert.deepEqual(sortOptions, { creationDate: -1 });
  } finally {
    QuestionModel.find = originalQuestionFind;
    server.closeAllConnections();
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

  const app = makeAdminApp();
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

test("PUT /questions/:questionId rejects a malformed question ID", async () => {
  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/questions/not-a-question-id`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: "Updated question",
          options: ["First", "Second", "Third"],
          correctAnswer: 0,
        }),
      },
    );

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Invalid question ID" });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("PUT /questions/:questionId replaces question data and stores the correct option", async () => {
  const originalFindById = QuestionModel.findById;
  const originalSave = QuestionModel.prototype.save;
  const question = new QuestionModel({
    text: "Old question",
    options: ["Old A", "Old B", "Old C"].map((text) => ({ text })),
  });
  question.correctAnswer = question.options[0]._id;

  Object.defineProperty(QuestionModel, "findById", {
    configurable: true,
    writable: true,
    value: async () => question,
  });
  QuestionModel.prototype.save = async function () {
    return this;
  };

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/questions/507f1f77bcf86cd799439011`,
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: "Updated question",
          options: ["Updated A", "Updated B", "Updated C", "Updated D"],
          correctAnswer: 2,
        }),
      },
    );

    const responseBody = await response.json();
    assert.equal(response.status, 200);
    assert.equal(responseBody.message, "Question updated successfully");
    assert.equal(question.text, "Updated question");
    assert.deepEqual(question.options.map((option) => option.text), [
      "Updated A",
      "Updated B",
      "Updated C",
      "Updated D",
    ]);
    assert.equal(
      question.correctAnswer.toString(),
      question.options[2]._id.toString(),
    );
  } finally {
    QuestionModel.findById = originalFindById;
    QuestionModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("DELETE /questions/:questionId deletes a question and handles invalid or missing IDs", async () => {
  const originalFindById = QuestionModel.findById;
  const originalQuestionDeleteOne = QuestionModel.prototype.deleteOne;
  const originalAssignmentFind = QuizQuestionModel.find;
  const originalAssignmentDeleteMany = QuizQuestionModel.deleteMany;
  const originalAssignmentSave = QuizQuestionModel.prototype.save;
  const originalQuizUpdateOne = QuizModel.updateOne;
  const question = new QuestionModel({
    text: "Question to delete",
    options: ["First", "Second", "Third"].map((text) => ({ text })),
  });
  question.correctAnswer = question.options[0]._id;
  let questionToDelete: InstanceType<typeof QuestionModel> | null = question;
  const firstQuizId = new Types.ObjectId();
  const secondQuizId = new Types.ObjectId();
  const questionId = new Types.ObjectId("507f1f77bcf86cd799439011");
  const assignments = [
    new QuizQuestionModel({
      quizId: firstQuizId,
      questionId,
      order: 0,
    }),
    new QuizQuestionModel({
      quizId: secondQuizId,
      questionId,
      order: 0,
    }),
  ];
  const remainingAssignment = new QuizQuestionModel({
    quizId: firstQuizId,
    questionId: new Types.ObjectId(),
    order: 1,
  });
  let deletedAssignmentFilter: Record<string, unknown> | undefined;
  let unpublishedQuizFilter: Record<string, unknown> | undefined;
  let deletedQuestion = false;

  Object.defineProperty(QuestionModel, "findById", {
    configurable: true,
    writable: true,
    value: () => ({ exec: async () => questionToDelete }),
  });
  QuestionModel.prototype.deleteOne = async function () {
    deletedQuestion = true;
    return this;
  };
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      if ("questionId" in filter) {
        return { exec: async () => assignments };
      }

      return {
        sort: () => ({
          exec: async () =>
            String(filter.quizId) === firstQuizId.toString()
              ? [remainingAssignment]
              : [],
        }),
      };
    },
  });
  Object.defineProperty(QuizQuestionModel, "deleteMany", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      deletedAssignmentFilter = filter;
      return { exec: async () => ({ deletedCount: 2 }) };
    },
  });
  QuizQuestionModel.prototype.save = async function () {
    return this;
  };
  Object.defineProperty(QuizModel, "updateOne", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>, update: Record<string, unknown>) => {
      assert.deepEqual(update, { isPublished: false });
      unpublishedQuizFilter = filter;
      return { exec: async () => ({ modifiedCount: 1 }) };
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/questions/507f1f77bcf86cd799439011`;

    const response = await fetch(url, { method: "DELETE" });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: "Question deleted successfully",
    });
    assert.deepEqual(deletedAssignmentFilter, {
      questionId: "507f1f77bcf86cd799439011",
    });
    assert.equal(remainingAssignment.order, 0);
    assert.deepEqual(unpublishedQuizFilter, { _id: secondQuizId.toString() });
    assert.equal(deletedQuestion, true);

    questionToDelete = null;
    deletedAssignmentFilter = undefined;
    const missingResponse = await fetch(url, { method: "DELETE" });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { error: "Question not found" });
    assert.equal(deletedAssignmentFilter, undefined);

    const invalidIdResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/questions/not-a-question-id`,
      { method: "DELETE" },
    );
    assert.equal(invalidIdResponse.status, 400);
    assert.deepEqual(await invalidIdResponse.json(), { error: "Invalid question ID" });
  } finally {
    QuestionModel.findById = originalFindById;
    QuestionModel.prototype.deleteOne = originalQuestionDeleteOne;
    QuizQuestionModel.find = originalAssignmentFind;
    QuizQuestionModel.deleteMany = originalAssignmentDeleteMany;
    QuizQuestionModel.prototype.save = originalAssignmentSave;
    QuizModel.updateOne = originalQuizUpdateOne;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quizzes/:quizId/begin starts a published quiz without exposing answers", async () => {
  const originalFindOne = QuizModel.findOne;
  const originalQuizQuestionFind = QuizQuestionModel.find;
  const originalQuestionFind = QuestionModel.find;
  const originalSessionFindOne = QuizSessionModel.findOne;
  const originalSessionSave = QuizSessionModel.prototype.save;
  const quiz = new QuizModel({
    title: "Begin quiz",
    createdBy: new Types.ObjectId(),
    isPublished: true,
  });
  const question = new QuestionModel({
    _id: "507f1f77bcf86cd799439014",
    text: "Quiz question",
    options: ["A", "B"].map((text) => ({ text })),
  });
  question.correctAnswer = question.options[0]._id;
  const assignment = new QuizQuestionModel({
    quizId: quiz._id,
    questionId: question._id,
    order: 0,
  });
  let quizToBegin: InstanceType<typeof QuizModel> | null = quiz;
  let createdSession: InstanceType<typeof QuizSessionModel> | undefined;
  let sessionToResume: InstanceType<typeof QuizSessionModel> | null = null;

  Object.defineProperty(QuizModel, "findOne", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => ({
      exec: async () =>
        filter.isPublished === true && quizToBegin?.isPublished
          ? quizToBegin
          : null,
    }),
  });
  Object.defineProperty(QuizQuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      sort: () => ({ exec: async () => [assignment] }),
    }),
  });
  Object.defineProperty(QuestionModel, "find", {
    configurable: true,
    writable: true,
    value: () => ({
      where: () => ({
        in: () => ({
          exec: async () => [question],
        }),
      }),
    }),
  });
  Object.defineProperty(QuizSessionModel, "findOne", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => ({
      sort: () => ({
        exec: async () =>
          filter.user?.toString() === adminUser.id ? sessionToResume : null,
      }),
    }),
  });
  Object.defineProperty(QuizSessionModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function (this: InstanceType<typeof QuizSessionModel>) {
      createdSession = this;
      return this;
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/507f1f77bcf86cd799439011/begin`;

    const response = await fetch(url, { method: "POST" });
    assert.equal(response.status, 200);
    const responseBody = await response.json();
    assert.equal(responseBody.sessionId, createdSession?._id.toString());
    assert.equal(createdSession?.user?.toString(), adminUser._id.toString());
    assert.equal(responseBody.questions[0].text, "Quiz question");
    assert.equal(responseBody.questions[0].order, 0);
    assert.ok(!("correctAnswer" in responseBody.questions[0]));
    assert.equal(createdSession?.questions[0].questionId.toString(), question._id.toString());
    assert.equal(
      createdSession?.questions[0].correctAnswer.toString(),
      question.correctAnswer.toString(),
    );
    assert.equal(
      createdSession?.questions[0].options[0].optionId.toString(),
      question.options[0]._id.toString(),
    );

    const selectedOption = question.options[0]._id;
    const laterQuestionId = new Types.ObjectId();
    const laterOptionId = new Types.ObjectId();
    createdSession!.questions.push({
      questionId: laterQuestionId,
      order: 1,
      text: "Later question",
      options: [{ optionId: laterOptionId, text: "Later option" }],
      correctAnswer: laterOptionId,
    });
    createdSession!.currentQuestionIndex = 1;
    createdSession!.selectedOptions.push({
      questionId: laterQuestionId,
      selectedOption: laterOptionId,
    });
    createdSession!.answers.push({
      questionId: question._id,
      selectedOption,
      isCorrect: true,
    });
    sessionToResume = createdSession!;

    const resumedResponse = await fetch(url, { method: "POST" });
    assert.equal(resumedResponse.status, 200);
    const resumedBody = await resumedResponse.json();
    assert.equal(resumedBody.sessionId, createdSession?._id.toString());
    assert.equal(resumedBody.currentQuestionIndex, 1);
    assert.deepEqual(resumedBody.selectedOptions, [{
      questionId: laterQuestionId.toString(),
      selectedOption: laterOptionId.toString(),
    }]);
    assert.deepEqual(resumedBody.answers, [{
      questionId: question._id.toString(),
      selectedOption: selectedOption.toString(),
      isCorrect: true,
      correctAnswer: question.correctAnswer.toString(),
    }]);

    const anonymousResponse = await fetch(url, {
      method: "POST",
      headers: { "x-test-anonymous": "true" },
    });
    assert.equal(anonymousResponse.status, 200);
    assert.equal(createdSession?.user, undefined);

    quiz.isPublished = false;
    const unpublishedResponse = await fetch(url, { method: "POST" });
    assert.equal(unpublishedResponse.status, 404);
    assert.deepEqual(await unpublishedResponse.json(), {
      message: "Quiz not found",
    });

    quizToBegin = null;
    const missingResponse = await fetch(url, { method: "POST" });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(await missingResponse.json(), { message: "Quiz not found" });

    const invalidResponse = await fetch(
      `http://127.0.0.1:${address.port}/api/quizzes/not-an-id/begin`,
      { method: "POST" },
    );
    assert.equal(invalidResponse.status, 400);
    assert.deepEqual(await invalidResponse.json(), { message: "Invalid quiz ID" });
  } finally {
    QuizModel.findOne = originalFindOne;
    QuizQuestionModel.find = originalQuizQuestionFind;
    QuestionModel.find = originalQuestionFind;
    QuizSessionModel.findOne = originalSessionFindOne;
    QuizSessionModel.prototype.save = originalSessionSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("PATCH /quiz-sessions/:sessionId/progress saves progress for its authenticated owner", async () => {
  const originalFindOne = QuizSessionModel.findOne;
  const originalSave = QuizSessionModel.prototype.save;
  const questionId = new Types.ObjectId();
  const secondQuestionId = new Types.ObjectId();
  const selectedOption = new Types.ObjectId();
  const secondOptionId = new Types.ObjectId();
  const session = new QuizSessionModel({
    quiz: new Types.ObjectId(),
    user: new Types.ObjectId(adminUser.id),
    questions: [{
      questionId,
      order: 0,
      text: "Progress question",
      options: [{ optionId: selectedOption, text: "Option" }],
      correctAnswer: selectedOption,
    }, {
      questionId: secondQuestionId,
      order: 1,
      text: "Second question",
      options: [{ optionId: secondOptionId, text: "Another option" }],
      correctAnswer: secondOptionId,
    }],
  });
  let requestedFilter: Record<string, unknown> | undefined;
  let saveCount = 0;

  Object.defineProperty(QuizSessionModel, "findOne", {
    configurable: true,
    writable: true,
    value: (filter: Record<string, unknown>) => {
      requestedFilter = filter;
      return {
        exec: async () =>
          filter.user?.toString() === adminUser.id ? session : null,
      };
    },
  });
  Object.defineProperty(QuizSessionModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function (this: InstanceType<typeof QuizSessionModel>) {
      saveCount += 1;
      return this;
    },
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quiz-sessions/${session._id}/progress`;
    const body = {
      currentQuestionIndex: 1,
      selectedOptions: [{
        questionId: questionId.toString(),
        selectedOption: selectedOption.toString(),
      }],
    };

    const response = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    assert.equal(response.status, 204);
    assert.deepEqual(requestedFilter, {
      _id: session._id.toString(),
      user: new Types.ObjectId(adminUser.id),
    });
    assert.equal(session.currentQuestionIndex, 1);
    assert.equal(session.selectedOptions.length, 1);
    assert.equal(session.selectedOptions[0].selectedOption.toString(), selectedOption.toString());

    const invalidResponse = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...body,
        selectedOptions: [{
          questionId: questionId.toString(),
          selectedOption: new Types.ObjectId().toString(),
        }],
      }),
    });
    assert.equal(invalidResponse.status, 400);
    assert.deepEqual(await invalidResponse.json(), {
      message: "Invalid quiz session progress",
    });
    assert.equal(saveCount, 1);

    const anonymousResponse = await fetch(url, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-test-anonymous": "true",
      },
      body: JSON.stringify(body),
    });
    assert.equal(anonymousResponse.status, 401);
  } finally {
    QuizSessionModel.findOne = originalFindOne;
    QuizSessionModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quizzes/:quizId/answer returns feedback and rejects invalid or duplicate answers", async () => {
  const originalFindOne = QuizSessionModel.findOne;
  const originalFindOneAndUpdate = QuizSessionModel.findOneAndUpdate;
  const quizId = "507f1f77bcf86cd799439011";
  const questionId = "507f1f77bcf86cd799439014";
  const secondQuestionId = "507f1f77bcf86cd799439015";
  const thirdQuestionId = "507f1f77bcf86cd79943901a";
  const sessionId = "507f1f77bcf86cd799439016";
  const correctOption = "507f1f77bcf86cd799439017";
  const incorrectOption = "507f1f77bcf86cd799439018";
  const invalidOption = "507f1f77bcf86cd799439019";
  const session = new QuizSessionModel({
    _id: sessionId,
    quiz: quizId,
    questions: [
      {
        questionId,
        order: 0,
        text: "First question",
        options: [
          { optionId: correctOption, text: "Correct" },
          { optionId: incorrectOption, text: "Incorrect" },
        ],
        correctAnswer: correctOption,
      },
      {
        questionId: secondQuestionId,
        order: 1,
        text: "Second question",
        options: [{ optionId: correctOption, text: "Correct" }],
        correctAnswer: correctOption,
      },
      {
        questionId: thirdQuestionId,
        order: 2,
        text: "Third question",
        options: [{ optionId: correctOption, text: "Correct" }],
        correctAnswer: correctOption,
      },
    ],
  });
  let simulateConcurrentAnswer = true;

  Object.defineProperty(QuizSessionModel, "findOne", {
    configurable: true,
    writable: true,
    value: (filter: { _id: string; quiz: string }) => ({
      exec: async () =>
        session._id.toString() === filter._id &&
        session.quiz.toString() === filter.quiz
          ? session
          : null,
    }),
  });
  Object.defineProperty(QuizSessionModel, "findOneAndUpdate", {
    configurable: true,
    writable: true,
    value: (
      filter: {
        _id: string;
        quiz: string;
        status: string;
        __v: number;
        "answers.questionId": { $ne: string };
      },
      update: {
        $push: { answers: { questionId: string; selectedOption: string; isCorrect: boolean; answeredAt: Date } };
        $inc: { __v: number };
      },
    ) => ({
      exec: async () => {
        const hasAnswer = session.answers.some(
          (answer) =>
            answer.questionId.toString() === filter["answers.questionId"].$ne,
        );
        if (
          simulateConcurrentAnswer &&
          !hasAnswer &&
          session.__v === filter.__v
        ) {
          simulateConcurrentAnswer = false;
          session.answers.push({
            questionId: secondQuestionId,
            selectedOption: correctOption,
            isCorrect: true,
            answeredAt: new Date(),
          });
          session.__v += 1;
          return null;
        }
        if (
          session._id.toString() !== filter._id ||
          session.quiz.toString() !== filter.quiz ||
          session.status !== filter.status ||
          session.__v !== filter.__v ||
          hasAnswer
        ) {
          return null;
        }
        session.answers.push(update.$push.answers);
        session.__v += update.$inc.__v;
        return session;
      },
    }),
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/quizzes/${quizId}/answer`;
    const submit = (input: Record<string, string>) => fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });

    const invalidOptionResponse = await submit({
      sessionId,
      questionId,
      selectedOption: invalidOption,
    });
    assert.equal(invalidOptionResponse.status, 400);
    assert.equal(session.answers.length, 0);

    const incorrectResponse = await submit({
      sessionId,
      questionId,
      selectedOption: incorrectOption,
    });
    assert.equal(incorrectResponse.status, 200);
    assert.deepEqual(await incorrectResponse.json(), {
      isCorrect: false,
      correctAnswer: correctOption,
    });
    assert.equal(session.answers.length, 2);

    const duplicateResponse = await submit({
      sessionId,
      questionId,
      selectedOption: correctOption,
    });
    assert.equal(duplicateResponse.status, 409);

    const correctResponse = await submit({
      sessionId,
      questionId: thirdQuestionId,
      selectedOption: correctOption,
    });
    assert.equal(correctResponse.status, 200);
    assert.deepEqual(await correctResponse.json(), {
      isCorrect: true,
      correctAnswer: correctOption,
    });
    assert.equal(session.status, "in_progress");
    assert.equal(session.completedAt, null);

    const completedResponse = await submit({
      sessionId,
      questionId,
      selectedOption: correctOption,
    });
    assert.equal(completedResponse.status, 409);

    const invalidBodyResponse = await submit({
      sessionId,
      questionId,
      selectedOption: "not-an-option-id",
    });
    assert.equal(invalidBodyResponse.status, 400);
  } finally {
    QuizSessionModel.findOne = originalFindOne;
    QuizSessionModel.findOneAndUpdate = originalFindOneAndUpdate;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /quiz-sessions/:sessionId/complete saves authenticated results and omits session internals", async () => {
  const originalFindById = QuizSessionModel.findById;
  const originalFindOneAndUpdate = QuizSessionModel.findOneAndUpdate;
  const originalAttemptExists = AttemptModel.exists;
  const originalAttemptFindOneAndUpdate = AttemptModel.findOneAndUpdate;
  const quizId = new Types.ObjectId();
  const userId = new Types.ObjectId();
  const questionId = new Types.ObjectId();
  const secondQuestionId = new Types.ObjectId();
  const correctOptionId = new Types.ObjectId();
  const incorrectOptionId = new Types.ObjectId();
  const anotherCorrectOptionId = new Types.ObjectId();
  const makeSession = (
    id: string,
    answers: object[],
    user?: Types.ObjectId,
  ) =>
    new QuizSessionModel({
      _id: id,
      quiz: quizId,
      ...(user && { user }),
      questions: [
        {
          questionId,
          order: 0,
          text: "First question",
          options: [
            { optionId: correctOptionId, text: "Correct" },
            { optionId: incorrectOptionId, text: "Incorrect" },
          ],
          correctAnswer: correctOptionId,
        },
        {
          questionId: secondQuestionId,
          order: 1,
          text: "Second question",
          options: [{ optionId: anotherCorrectOptionId, text: "Answer" }],
          correctAnswer: anotherCorrectOptionId,
        },
      ],
      answers,
    });
  const incompleteSessionId = new Types.ObjectId().toString();
  const authenticatedSessionId = new Types.ObjectId().toString();
  const concurrentSessionId = new Types.ObjectId().toString();
  const existingAttemptSessionId = new Types.ObjectId().toString();
  const recoverySessionId = new Types.ObjectId().toString();
  const anonymousSessionId = new Types.ObjectId().toString();
  const sessions = new Map([
    [
      incompleteSessionId,
      makeSession(
        incompleteSessionId,
        [{ questionId, selectedOption: correctOptionId, isCorrect: true }],
        userId,
      ),
    ],
    [
      authenticatedSessionId,
      makeSession(
        authenticatedSessionId,
        [
          { questionId, selectedOption: correctOptionId, isCorrect: true },
          {
            questionId: secondQuestionId,
            selectedOption: anotherCorrectOptionId,
            isCorrect: true,
          },
        ],
        userId,
      ),
    ],
    [
      existingAttemptSessionId,
      makeSession(
        existingAttemptSessionId,
        [
          { questionId, selectedOption: correctOptionId, isCorrect: true },
          {
            questionId: secondQuestionId,
            selectedOption: anotherCorrectOptionId,
            isCorrect: true,
          },
        ],
        userId,
      ),
    ],
    [
      concurrentSessionId,
      makeSession(
        concurrentSessionId,
        [
          { questionId, selectedOption: correctOptionId, isCorrect: true },
          {
            questionId: secondQuestionId,
            selectedOption: anotherCorrectOptionId,
            isCorrect: true,
          },
        ],
        userId,
      ),
    ],
    [
      recoverySessionId,
      makeSession(
        recoverySessionId,
        [
          { questionId, selectedOption: correctOptionId, isCorrect: true },
          {
            questionId: secondQuestionId,
            selectedOption: anotherCorrectOptionId,
            isCorrect: true,
          },
        ],
        userId,
      ),
    ],
    [
      anonymousSessionId,
      makeSession(
        anonymousSessionId,
        [
          { questionId, selectedOption: incorrectOptionId, isCorrect: false },
          {
            questionId: secondQuestionId,
            selectedOption: anotherCorrectOptionId,
            isCorrect: true,
          },
        ],
      ),
    ],
  ]);
  const savedAttempts: InstanceType<typeof AttemptModel>[] = [];
  let failRecoveryAttemptUpsert = true;
  let attemptUpsertCount = 0;

  Object.defineProperty(QuizSessionModel, "findById", {
    configurable: true,
    writable: true,
    value: (id: string) => ({ exec: async () => sessions.get(id) ?? null }),
  });
  Object.defineProperty(QuizSessionModel, "findOneAndUpdate", {
    configurable: true,
    writable: true,
    value: (
      filter: { _id: Types.ObjectId; status: string; __v: number },
      update: {
        $set: { status: string; completedAt: Date };
        $inc: { __v: number };
      },
    ) => ({
      exec: async () => {
        const session = sessions.get(filter._id.toString());
        if (
          !session
          || session.status !== filter.status
          || session.__v !== filter.__v
        ) {
          return null;
        }
        session.status = update.$set.status as "completed";
        session.completedAt = update.$set.completedAt;
        session.__v += update.$inc.__v;
        return session;
      },
    }),
  });
  Object.defineProperty(AttemptModel, "findOneAndUpdate", {
    configurable: true,
    writable: true,
    value: (
      filter: { session: Types.ObjectId },
      update: { $setOnInsert: Record<string, unknown> },
      options: { upsert: boolean; new: boolean; runValidators: boolean },
    ) => ({
      exec: async () => {
        attemptUpsertCount += 1;
        const sessionId = filter.session.toString();
        assert.deepEqual(options, {
          upsert: true,
          new: true,
          runValidators: true,
        });
        if (sessionId === recoverySessionId && failRecoveryAttemptUpsert) {
          failRecoveryAttemptUpsert = false;
          throw new Error("Attempt upsert failed");
        }

        const existingAttempt = savedAttempts.find(
          (attempt) => attempt.session.toString() === sessionId,
        );
        if (existingAttempt) {
          return existingAttempt;
        }

        const attempt = new AttemptModel(update.$setOnInsert);
        savedAttempts.push(attempt);
        return attempt;
      },
    }),
  });
  Object.defineProperty(AttemptModel, "exists", {
    configurable: true,
    writable: true,
    value: async (filter: { session: string }) =>
      savedAttempts.some((attempt) => attempt.session.toString() === filter.session)
        ? { _id: filter.session }
        : null,
  });

  const app = makeAdminApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const complete = (sessionId: string) =>
      fetch(
        `http://127.0.0.1:${address.port}/api/quiz-sessions/${sessionId}/complete`,
        { method: "POST" },
      );

    const incompleteResponse = await complete(incompleteSessionId);
    assert.equal(incompleteResponse.status, 400);
    assert.equal(savedAttempts.length, 0);
    assert.equal(sessions.get(incompleteSessionId)?.status, "in_progress");

    const response = await complete(authenticatedSessionId);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.score, 2);
    assert.equal(result.totalQuestions, 2);
    assert.equal(result.percentage, 100);
    assert.deepEqual(result.answers, [
      {
        questionId: questionId.toString(),
        selectedOption: correctOptionId.toString(),
        isCorrect: true,
      },
      {
        questionId: secondQuestionId.toString(),
        selectedOption: anotherCorrectOptionId.toString(),
        isCorrect: true,
      },
    ]);
    assert.equal("correctAnswer" in result, false);
    assert.equal("questions" in result, false);
    assert.equal("user" in result, false);
    assert.equal(sessions.get(authenticatedSessionId)?.status, "completed");
    assert.ok(sessions.get(authenticatedSessionId)?.completedAt instanceof Date);
    assert.equal(savedAttempts.length, 1);
    assert.equal(savedAttempts[0].session.toString(), authenticatedSessionId);
    assert.equal(savedAttempts[0].user.toString(), userId.toString());
    assert.equal(savedAttempts[0].correctAnswers, 2);
    assert.equal(savedAttempts[0].totalQuestions, 2);
    assert.equal(savedAttempts[0].answers[0].questionSnapshot.text, "First question");
    assert.equal(
      savedAttempts[0].answers[0].questionSnapshot.options[0].text,
      "Correct",
    );

    const duplicateResponse = await complete(authenticatedSessionId);
    assert.equal(duplicateResponse.status, 409);
    assert.equal(savedAttempts.length, 1);

    const concurrentResponses = await Promise.all([
      complete(concurrentSessionId),
      complete(concurrentSessionId),
    ]);
    assert.ok(concurrentResponses.some((concurrentResponse) =>
      concurrentResponse.status === 200
    ));
    assert.ok(concurrentResponses.every((concurrentResponse) =>
      concurrentResponse.status === 200 || concurrentResponse.status === 409
    ));
    assert.equal(sessions.get(concurrentSessionId)?.status, "completed");
    assert.equal(
      savedAttempts.filter(
        (attempt) => attempt.session.toString() === concurrentSessionId,
      ).length,
      1,
    );
    assert.equal(savedAttempts.length, 2);

    const failedAttemptResponse = await complete(recoverySessionId);
    assert.equal(failedAttemptResponse.status, 500);
    assert.equal(sessions.get(recoverySessionId)?.status, "completed");
    assert.equal(savedAttempts.length, 2);

    const callsBeforeRecovery = attemptUpsertCount;
    const recoveredResponse = await complete(recoverySessionId);
    assert.equal(recoveredResponse.status, 200);
    assert.equal(savedAttempts.length, 3);
    assert.ok(
      savedAttempts.some(
        (attempt) => attempt.session.toString() === recoverySessionId,
      ),
    );
    assert.equal(attemptUpsertCount, callsBeforeRecovery + 1);

    const anonymousResponse = await complete(anonymousSessionId);
    assert.equal(anonymousResponse.status, 200);
    const anonymousResult = await anonymousResponse.json();
    assert.equal(anonymousResult.score, 1);
    assert.equal(anonymousResult.percentage, 50);
    assert.equal(savedAttempts.length, 3);

    savedAttempts.push(
      new AttemptModel({
        session: new Types.ObjectId(existingAttemptSessionId),
        user: userId,
        quiz: quizId,
        answers: [],
        correctAnswers: 2,
        totalQuestions: 2,
        percentage: 100,
      }),
    );
    const existingAttemptResponse = await complete(existingAttemptSessionId);
    assert.equal(existingAttemptResponse.status, 409);
    assert.equal(sessions.get(existingAttemptSessionId)?.status, "completed");
    assert.equal(
      savedAttempts.filter(
        (attempt) => attempt.session.toString() === existingAttemptSessionId,
      ).length,
      1,
    );

    const missingResponse = await complete(new Types.ObjectId().toString());
    assert.equal(missingResponse.status, 404);
    const invalidResponse = await complete("not-a-session-id");
    assert.equal(invalidResponse.status, 400);
  } finally {
    QuizSessionModel.findById = originalFindById;
    QuizSessionModel.findOneAndUpdate = originalFindOneAndUpdate;
    AttemptModel.exists = originalAttemptExists;
    AttemptModel.findOneAndUpdate = originalAttemptFindOneAndUpdate;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
