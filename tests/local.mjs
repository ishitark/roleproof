import test from "node:test";
import assert from "node:assert/strict";
import { localReview, redact, prompts } from "../public/local.js";
test("missing and direct requirements stay separate", () => {
  const x = localReview(
    "I shipped Python FastAPI services.",
    "Python FastAPI services.\nKubernetes infrastructure.",
  );
  assert.deepEqual(
    x.rows.map((r) => r.status),
    ["direct", "missing"],
  );
  assert.equal(prompts(x.rows).length, 2);
});
test("contact masking", () =>
  assert.equal(
    redact("foo@example.org https://example.org"),
    "[email] [link]",
  ));
test("no fabricated supporting text", () => {
  const x = localReview("Measured product usage in Python.", "Python and SQL.");
  assert.equal(x.rows[0].status, "partial");
  assert.equal(x.rows[0].evidence, "Measured product usage in Python.");
});
