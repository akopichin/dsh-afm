import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { apply } from "../index.js";

const owner = { principal: { kind: "owner" } };

async function apiHandler(t, admit) {
  const home = await mkdtemp(path.join(tmpdir(), "afm-api-auth-"));
  const previousHome = process.env.HOME;
  process.env.HOME = home;
  const disposers = [];
  let route;
  await apply({
    effect: (run) => disposers.push(run()),
    skills: { register() {} },
    tools: { register() {} },
    connection: { admit },
    webServer: {
      register(value) {
        route = value;
        return () => {};
      },
    },
  });
  t.after(async () => {
    for (const dispose of disposers) dispose?.();
    process.env.HOME = previousHome;
    await rm(home, { recursive: true, force: true });
  });
  return route.handler;
}

async function post(handler, peer, headers = { "x-dsh-afm": "1" }) {
  const response = { status: 200, body: "" };
  const body = Buffer.from(JSON.stringify({ action: "setupStatus" }));
  const req = Object.assign(
    (async function* () {
      yield body;
    })(),
    { method: "POST", headers },
  );
  const res = {
    writeHead: (status) => (response.status = status),
    setHeader() {},
    end: (text = "") => (response.body = text),
  };
  await handler(req, res, peer);
  return response;
}

test("DSH 0.3 passes the admitted peer and admit is not called", async (t) => {
  const handler = await apiHandler(t, () => {
    throw Error(
      'cannot get property "connection.authentication" without inject',
    );
  });
  const response = await post(handler, owner);
  assert.equal(response.status, 200);
  assert.ok(JSON.parse(response.body).value);
  assert.equal((await post(handler, owner, {})).status, 403);
  const guest = { principal: { kind: "guest" } };
  assert.equal((await post(handler, guest)).status, 403);
});

test("DSH 0.2 has no peer argument, so the plugin admits the request", async (t) => {
  let admission = { peer: owner };
  const handler = await apiHandler(t, () => admission);
  assert.equal((await post(handler)).status, 200);
  admission = { rejection: 401 };
  assert.equal((await post(handler)).status, 401);
});
