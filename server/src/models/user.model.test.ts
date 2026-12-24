import assert from "node:assert/strict";
import test from "node:test";
import { Error as MongooseError } from "mongoose";
import { UserModel } from "./user.model.js";

test("validates a user and applies normal-user defaults", async () => {
  const user = new UserModel({
    username: "  QuizUser  ",
    email: "  quiz@example.com  ",
    password: "password-hash",
  });

  await user.validate();

  assert.equal(user.username, "quizuser");
  assert.equal(user.email, "quiz@example.com");
  assert.equal(user.isAdmin, false);
});

test("allows an explicitly assigned admin role", async () => {
  const user = new UserModel({
    username: "admin",
    email: "admin@example.com",
    password: "password-hash",
    isAdmin: true,
  });

  await user.validate();

  assert.equal(user.isAdmin, true);
});

test("requires username, email, and password", async () => {
  await assert.rejects(new UserModel({}).validate(), (error: unknown) => {
    assert.ok(error instanceof MongooseError.ValidationError);
    assert.ok(error.errors.username);
    assert.ok(error.errors.email);
    assert.ok(error.errors.password);
    return true;
  });
});
