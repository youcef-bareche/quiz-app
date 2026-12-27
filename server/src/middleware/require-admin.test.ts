import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { requireAdmin } from "./require-admin.js";

async function requestAs(user?: Express.Request["user"]): Promise<number> {
  const app = express();
  app.use((req, _res, next) => {
    req.user = user;
    next();
  });
  app.get("/protected", requireAdmin, (_req, res) => {
    res.sendStatus(204);
  });

  const server = app.listen(0);
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const response = await fetch(`http://127.0.0.1:${address.port}/protected`);
    return response.status;
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test("requireAdmin distinguishes unauthenticated users from regular users", async () => {
  assert.equal(await requestAs(), 401);
  assert.equal(
    await requestAs({
      id: "507f1f77bcf86cd799439011",
      username: "regular",
      email: "regular@example.com",
      isAdmin: false,
    }),
    403,
  );
});

test("requireAdmin allows admin users", async () => {
  assert.equal(
    await requestAs({
      id: "507f1f77bcf86cd799439011",
      username: "admin",
      email: "admin@example.com",
      isAdmin: true,
    }),
    204,
  );
});
