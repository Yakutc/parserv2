import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../public/_worker.js";
function harness() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const DB = {
    prepare(sql) {
      const q = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => q.get(...args),
            run: () => ({ meta: q.run(...args) }),
          };
        },
      };
    },
  };
  const call = async (method, auth, payload = "x".repeat(43)) => {
    const headers = {
      "Content-Type": "application/json",
      "Content-Length": "65",
    };
    if (auth) headers.Authorization = "Bearer " + auth;
    const req = new Request("https://example.org/api/" + "a".repeat(64), {
      method,
      headers,
      body: ["PUT", "POST"].includes(method)
        ? JSON.stringify({ payload })
        : undefined,
    });
    return worker.fetch(req, { DB }, { waitUntil() {} });
  };
  return { call, db };
}
const auth = "a".repeat(43);
test("a document can receive exactly one response and only its owner can retrieve it", async () => {
  const { call } = harness();
  assert.equal((await call("PUT")).status, 403);
  assert.equal((await call("PUT", auth)).status, 201);
  assert.equal((await call("PUT", auth)).status, 409);
  assert.equal((await call("POST", null, "z".repeat(50))).status, 200);
  assert.equal((await call("POST")).status, 409);
  assert.equal((await (await call("GET")).json()).response, undefined);
  assert.equal(
    (await (await call("GET", auth)).json()).response,
    "z".repeat(50),
  );
  assert.equal((await call("GET", "b".repeat(43))).status, 404);
  assert.equal((await call("DELETE", "b".repeat(43))).status, 404);
  assert.equal((await call("DELETE", auth)).status, 200);
  assert.equal((await call("GET")).status, 404);
});
test("expired links reject reads and writes", async () => {
  const { call, db } = harness();
  assert.equal((await call("PUT", auth, "bad payload")).status, 400);
  await call("PUT", auth);
  db.exec("update shares set created=1");
  assert.equal((await call("GET")).status, 404);
  assert.equal((await call("POST")).status, 409);
});
