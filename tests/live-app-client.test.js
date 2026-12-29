import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const client = readFileSync(new URL("../client.js", import.meta.url), "utf8");
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("opens a newly reachable app once without opening old tabs on startup", async () => {
  const storage = new Map();
  const opened = [];
  let mounted = "session-1";
  let rows = [{ key: "old", session: "session-1", liveApp: "http://127.0.0.1:5001/", state: "running" }];
  let nextTick;
  let plugin;
  runInNewContext(client, {
    window: { __ModuleLoader__: { load: (value) => { plugin = value.factory(() => ({ createElement() {} })); } } },
    fetch: async () => ({ ok: true, json: async () => ({ value: rows }) }),
    setTimeout: (fn) => { nextTick = fn; return 1; },
    clearTimeout() {},
    localStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  let dispose;
  const ctx = {
    effect: (fn) => { const result = fn(); if (typeof result === "function") dispose = result; },
    sidebarRight: {
      mounted: { getSnapshot: () => mounted },
      openTab: (kind, options) => opened.push([kind, options.params.url]),
    },
    sidebarRightTabs: { register: () => () => {} },
    slots: { inject() {} },
    inject() {},
  };
  plugin.apply(ctx);
  await tick();
  assert.equal(opened.length, 0);
  rows = [...rows, { key: "new", session: "session-1", liveApp: "http://127.0.0.1:5002/", state: "running" }];
  nextTick();
  await tick();
  assert.deepEqual(opened, [["browser", "http://127.0.0.1:5002/"]]);
  rows = [...rows, { key: "other", session: "session-2", liveApp: "http://127.0.0.1:5003/", state: "running" }];
  nextTick();
  await tick();
  assert.equal(opened.length, 1);
  mounted = "session-2";
  nextTick();
  await tick();
  assert.deepEqual(opened[1], ["browser", "http://127.0.0.1:5003/"]);
  dispose();
});
