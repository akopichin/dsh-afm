import assert from "node:assert/strict";
import test from "node:test";
import { appURLForRun, discoverLiveApps } from "../live-app.js";

const ports = {
  "8080/tcp": [{ HostIp: "127.0.0.1", HostPort: "8080" }],
  "18080/tcp": [{ HostIp: "127.0.0.1", HostPort: "58719" }],
};

test("maps a managed dashboard's published port to the app port", () => {
  assert.equal(appURLForRun("http://127.0.0.1:8080", [ports]), "http://127.0.0.1:58719/");
  assert.equal(appURLForRun("http://localhost:8080", [ports]), "http://127.0.0.1:58719/");
  assert.equal(appURLForRun("http://attacker.example:8080", [ports]), null);
  assert.equal(appURLForRun("http://127.0.0.1:8080", [ports, ports]), null);
  assert.equal(appURLForRun("http://127.0.0.1:8080", [{ ...ports, "18080/tcp": [{ HostIp: "0.0.0.0", HostPort: "58719" }] }]), null);
});

test("discovers only reachable app URLs for active plugin runs", async () => {
  const commands = [];
  const run = async (_command, args) => {
    commands.push(args);
    return { stdout: args[0] === "ps" ? "a".repeat(12) + "\n" : JSON.stringify(ports) + "\n" };
  };
  const request = async (url, options) => {
    assert.equal(url, "http://127.0.0.1:58719/");
    assert.equal(options.redirect, "manual");
    return { status: 200 };
  };
  const active = { key: "run", apiUrl: "http://127.0.0.1:8080", mode: "dashboard", apiLive: true, origin: "desktop" };
  const external = { ...active, key: "external", origin: "external" };
  const rows = await discoverLiveApps([active, external], { run, request });
  assert.equal(rows[0].liveApp, "http://127.0.0.1:58719/");
  assert.equal(rows[1].liveApp, undefined);
  assert.equal(commands.length, 2);
});

test("ignores unavailable Docker and unready app without breaking runs", async () => {
  const row = { apiUrl: "http://127.0.0.1:8080", mode: "dashboard", apiLive: true, origin: "desktop" };
  assert.deepEqual(await discoverLiveApps([row], { run: async () => { throw Error("offline"); } }), [row]);
  const run = async (_command, args) => ({ stdout: args[0] === "ps" ? "a".repeat(12) : JSON.stringify(ports) });
  assert.deepEqual(await discoverLiveApps([row], { run, request: async () => ({ status: 503 }) }), [row]);
  assert.deepEqual(await discoverLiveApps([row], { run, request: async () => ({ status: 404 }) }), [row]);
});
