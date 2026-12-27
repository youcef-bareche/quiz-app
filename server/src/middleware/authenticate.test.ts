import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/user.model.js";
import { authenticate } from "./authenticate.js";

const jwtSecret = "test-secret-that-is-at-least-32-characters";

function makeApp() {
  const app = express();
  app.get("/private", authenticate, (req, res) => {
    res.json({ user: req.user });
  });
  return app;
}

async function withServer(
  app: express.Express,
  run: (url: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    await run(`http://127.0.0.1:${address.port}/private`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("authenticate rejects missing and malformed bearer tokens", async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = jwtSecret;

  try {
    await withServer(makeApp(), async (url) => {
      const missingTokenResponse = await fetch(url);
      assert.equal(missingTokenResponse.status, 401);

      const malformedTokenResponse = await fetch(url, {
        headers: { authorization: "Bearer not-a-jwt" },
      });
      assert.equal(malformedTokenResponse.status, 401);

      const invalidSignatureToken = jwt.sign(
        { sub: "507f1f77bcf86cd799439011" },
        "a-different-signing-secret-with-32-characters",
      );
      const invalidSignatureResponse = await fetch(url, {
        headers: { authorization: `Bearer ${invalidSignatureToken}` },
      });
      assert.equal(invalidSignatureResponse.status, 401);
    });
  } finally {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  }
});

test("authenticate rejects expired tokens", async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = jwtSecret;

  try {
    const expiredToken = jwt.sign(
      { sub: "507f1f77bcf86cd799439011" },
      jwtSecret,
      { expiresIn: -1 },
    );

    await withServer(makeApp(), async (url) => {
      const response = await fetch(url, {
        headers: { authorization: `Bearer ${expiredToken}` },
      });

      assert.equal(response.status, 401);
    });
  } finally {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  }
});

test("authenticate loads the user and attaches safe user information", async () => {
  const originalFindById = UserModel.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = jwtSecret;
  const user = new UserModel({
    _id: "507f1f77bcf86cd799439011",
    username: "john",
    email: "john@example.com",
    password: "not-returned",
  });
  const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: "15m" });
  let loadedId: string | undefined;
  let selection: string | undefined;

  Object.defineProperty(UserModel, "findById", {
    configurable: true,
    writable: true,
    value: (id: string) => {
      loadedId = id;
      return {
        select: (fields: string) => {
          selection = fields;
          return { exec: async () => user };
        },
      };
    },
  });

  try {
    await withServer(makeApp(), async (url) => {
      const response = await fetch(url, {
        headers: { authorization: `Bearer ${token}` },
      });

      assert.equal(response.status, 200);
      assert.equal(loadedId, user.id);
      assert.equal(selection, "-password");
      assert.deepEqual(await response.json(), {
        user: {
          id: user.id,
          username: "john",
          email: "john@example.com",
          isAdmin: false,
        },
      });
    });
  } finally {
    UserModel.findById = originalFindById;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  }
});

test("authenticate rejects tokens for users that no longer exist", async () => {
  const originalFindById = UserModel.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = jwtSecret;
  Object.defineProperty(UserModel, "findById", {
    configurable: true,
    writable: true,
    value: () => ({
      select: () => ({ exec: async () => null }),
    }),
  });
  const token = jwt.sign({ sub: "507f1f77bcf86cd799439011" }, jwtSecret);

  try {
    await withServer(makeApp(), async (url) => {
      const response = await fetch(url, {
        headers: { authorization: `Bearer ${token}` },
      });

      assert.equal(response.status, 401);
    });
  } finally {
    UserModel.findById = originalFindById;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  }
});
