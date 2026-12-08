import assert from "node:assert/strict";
import test from "node:test";
import { orderRuns } from "../runs.js";

test("active runs precede pending launches, offline rows and finished runs", () => {
  const rows = [
    { key: "done-live", state: "finished", status: "finished", apiLive: true },
    { key: "offline", state: "offline" },
    { key: "api", state: "api-only", apiLive: true },
    { key: "exited", state: "finished", launchState: "exited" },
    { key: "starting", state: "finished", launchState: "starting" },
    { key: "running", state: "running", apiLive: true },
    { key: "interrupted", state: "offline", status: "interrupted" },
  ];
  const result = orderRuns(rows);
  assert.deepEqual(
    result.map((r) => r.key),
    [
      "api",
      "running",
      "offline",
      "starting",
      "done-live",
      "exited",
      "interrupted",
    ],
  );
  assert.deepEqual(
    result.filter((r) => r.finished).map((r) => r.key),
    ["done-live", "exited", "interrupted"],
  );
});
