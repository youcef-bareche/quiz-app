import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { healthRouter } from "./health.routes.js";

test("GET /hello responds with the greeting", async () => {
  const app = express();
  app.use("/api/health", healthRouter);

  const server = app.listen(0);
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");

    const response = await fetch(`http://127.0.0.1:${address.port}/api/health/hello`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { message: "Hello from Quiz App!" });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
