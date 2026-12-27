import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { UserModel } from "../models/user.model.js";
import { authRouter } from "./auth.routes.js";

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  return app;
}

test("POST /register hashes the password and returns a regular user", async () => {
  const originalExists = UserModel.exists;
  const originalSave = UserModel.prototype.save;
  let createdUser: InstanceType<typeof UserModel> | undefined;

  Object.defineProperty(UserModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => null,
  });
  Object.defineProperty(UserModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function (this: InstanceType<typeof UserModel>) {
      createdUser = this;
      return this;
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword123!",
      }),
    });

    assert.equal(response.status, 201);
    const responseText = await response.text();
    const responseBody = JSON.parse(responseText) as {
      user: { id: string; username: string; email: string; isAdmin: boolean };
    };
    assert.equal(typeof responseBody.user.id, "string");
    assert.equal(responseBody.user.username, "john");
    assert.equal(responseBody.user.email, "john@example.com");
    assert.equal(responseBody.user.isAdmin, false);
    assert.equal(responseText.includes("StrongPassword123!"), false);
    assert.equal(responseText.includes("password"), false);
    assert.ok(createdUser);
    assert.notEqual(createdUser.password, "StrongPassword123!");
    assert.match(createdUser.password, /^scrypt\$[a-f0-9]+\$[a-f0-9]+$/);
    assert.equal(createdUser.isAdmin, false);
  } finally {
    UserModel.exists = originalExists;
    UserModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /register rejects invalid request bodies", async () => {
  const originalExists = UserModel.exists;
  let checkedForDuplicate = false;
  Object.defineProperty(UserModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => {
      checkedForDuplicate = true;
      return null;
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "john",
        email: "not-an-email",
        password: "short",
      }),
    });

    assert.equal(response.status, 400);
    assert.equal(checkedForDuplicate, false);
  } finally {
    UserModel.exists = originalExists;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /register returns 409 for an existing username or email", async () => {
  const originalExists = UserModel.exists;
  const originalSave = UserModel.prototype.save;
  Object.defineProperty(UserModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => ({ _id: "existing-user" }),
  });
  Object.defineProperty(UserModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function () {
      throw new Error("A duplicate user must not be created");
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword123!",
      }),
    });

    assert.equal(response.status, 409);
  } finally {
    UserModel.exists = originalExists;
    UserModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /register returns 409 when a duplicate wins a concurrent insert", async () => {
  const originalExists = UserModel.exists;
  const originalSave = UserModel.prototype.save;
  Object.defineProperty(UserModel, "exists", {
    configurable: true,
    writable: true,
    value: async () => null,
  });
  Object.defineProperty(UserModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function () {
      throw Object.assign(new Error("duplicate key"), { code: 11000 });
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "john",
        email: "john@example.com",
        password: "StrongPassword123!",
      }),
    });

    assert.equal(response.status, 409);
  } finally {
    UserModel.exists = originalExists;
    UserModel.prototype.save = originalSave;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
