import assert from "node:assert/strict";
import { randomBytes, scrypt } from "node:crypto";
import test from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/user.model.js";
import { authRouter } from "./auth.routes.js";

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  return app;
}

function makeLegacyScryptHash(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(`scrypt$${salt}$${derivedKey.toString("hex")}`);
    });
  });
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
    assert.equal(await bcrypt.compare("StrongPassword123!", createdUser.password), true);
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

test("POST /login returns a JWT and safe user information for valid credentials", async () => {
  const originalFindOne = UserModel.findOne;
  const originalJwtSecret = process.env.JWT_SECRET;
  const jwtSecret = "test-secret-that-is-at-least-32-characters";
  process.env.JWT_SECRET = jwtSecret;
  const passwordHash = await bcrypt.hash("StrongPassword123!", 4);
  const user = new UserModel({
    username: "john",
    email: "john@example.com",
    password: passwordHash,
  });
  let selectedPassword = false;

  Object.defineProperty(UserModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => ({
      select: (selection: string) => {
        selectedPassword = selection === "+password";
        return { exec: async () => user };
      },
    }),
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "JOHN@example.com",
        password: "StrongPassword123!",
      }),
    });

    assert.equal(response.status, 200);
    const responseText = await response.text();
    const responseBody = JSON.parse(responseText) as {
      token: string;
      user: { id: string; username: string; email: string; isAdmin: boolean };
    };
    assert.equal(selectedPassword, true);
    const tokenPayload = jwt.verify(responseBody.token, jwtSecret);
    assert.ok(typeof tokenPayload !== "string");
    assert.equal(tokenPayload.sub, user.id);
    assert.equal(typeof tokenPayload.exp, "number");
    assert.equal(responseBody.user.id, user.id);
    assert.equal(responseBody.user.username, "john");
    assert.equal(responseBody.user.email, "john@example.com");
    assert.equal(responseBody.user.isAdmin, false);
    assert.equal(responseText.includes(passwordHash), false);
  } finally {
    UserModel.findOne = originalFindOne;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /login rejects invalid credentials", async () => {
  const originalFindOne = UserModel.findOne;
  const passwordHash = await bcrypt.hash("StrongPassword123!", 4);
  const user = new UserModel({
    username: "john",
    email: "john@example.com",
    password: passwordHash,
  });
  let lookupCount = 0;
  Object.defineProperty(UserModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => {
      lookupCount += 1;
      return {
        select: () => ({ exec: async () => user }),
      };
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const invalidRequest = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "not-an-email",
        password: "WrongPassword123!",
      }),
    });

    assert.equal(invalidRequest.status, 400);
    assert.equal(lookupCount, 0);

    const invalidCredentials = await fetch(
      `http://127.0.0.1:${address.port}/api/auth/login`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "john@example.com",
          password: "WrongPassword123!",
        }),
      },
    );

    assert.equal(invalidCredentials.status, 401);
    assert.equal(lookupCount, 1);
  } finally {
    UserModel.findOne = originalFindOne;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("GET /me requires authentication and returns the authenticated user", async () => {
  const originalFindById = UserModel.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const jwtSecret = "test-secret-that-is-at-least-32-characters";
  process.env.JWT_SECRET = jwtSecret;
  const user = new UserModel({
    _id: "507f1f77bcf86cd799439011",
    username: "admin",
    email: "admin@example.com",
    password: "not-returned",
    isAdmin: true,
  });
  const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: "15m" });
  Object.defineProperty(UserModel, "findById", {
    configurable: true,
    writable: true,
    value: () => ({
      select: () => ({ exec: async () => user }),
    }),
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/api/auth/me`;

    const unauthenticatedResponse = await fetch(url);
    assert.equal(unauthenticatedResponse.status, 401);

    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      id: user.id,
      username: "admin",
      email: "admin@example.com",
      isAdmin: true,
    });
  } finally {
    UserModel.findById = originalFindById;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("POST /login upgrades a valid legacy scrypt hash to bcrypt", async () => {
  const originalFindOne = UserModel.findOne;
  const originalSave = UserModel.prototype.save;
  const originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";
  const user = new UserModel({
    username: "john",
    email: "john@example.com",
    password: await makeLegacyScryptHash("StrongPassword123!"),
  });
  let wasSaved = false;

  Object.defineProperty(UserModel, "findOne", {
    configurable: true,
    writable: true,
    value: () => ({
      select: () => ({ exec: async () => user }),
    }),
  });
  Object.defineProperty(UserModel.prototype, "save", {
    configurable: true,
    writable: true,
    value: async function (this: InstanceType<typeof UserModel>) {
      wasSaved = true;
      return this;
    },
  });

  const app = makeApp();
  const server = app.listen(0);

  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "john@example.com",
        password: "StrongPassword123!",
      }),
    });

    assert.equal(response.status, 200);
    assert.equal(wasSaved, true);
    assert.equal(await bcrypt.compare("StrongPassword123!", user.password), true);
  } finally {
    UserModel.findOne = originalFindOne;
    UserModel.prototype.save = originalSave;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
