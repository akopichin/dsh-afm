import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const client = readFileSync(new URL("../client.js", import.meta.url), "utf8");
const tick = () => new Promise((resolve) => setImmediate(resolve));
const run = (name, extra) => ({
  key: name, runId: name + "-20261229-124638-9d0b", instanceId: "i", name, projectRoot: "/work/" + name,
  apiLive: true, can: { open: true }, ...extra,
});

const [A, B, C] = ["aa", "bb", "cc"].map((name) => ({ projectRoot: "/work/" + name }));

async function mount(rows) {
  const state = { rows, opened: [], commands: new Map() };
  let plugin, RunBar;
  const element = () => ({ append() {}, remove() {}, setAttribute() {}, classList: { contains: () => false } });
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat(Infinity) }),
    useSyncExternalStore: (_subscribe, get) => get(),
  };
  runInNewContext(client, {
    window: {
      __ModuleLoader__: { load: (value) => { plugin = value.factory(() => React); } },
      addEventListener() {}, removeEventListener() {},
    },
    document: { createElement: element, body: { append() {} } },
    console,
    fetch: async (_url, options) => {
      const { action, args } = JSON.parse(options.body);
      return { ok: true, json: async () => ({ value: action === "open" ? "http://127.0.0.1:9/" + args.id : state.rows }) };
    },
    setTimeout: (fn) => { state.poll = fn; return 1; },
    clearTimeout() {},
    localStorage: { getItem: () => "1", setItem() {} },
  });
  const shortcuts = { register: (command) => { state.commands.set(command.id, command); return () => {}; } };
  const ctx = {
    effect: (fn) => fn(),
    inject: (_names, fn) => fn({ effect: (start) => start(), shortcuts }),
    sidebarRight: {
      mounted: { getSnapshot: () => "s" },
      openTab: (kind, options) => state.opened.push([kind, options.params.url]),
    },
    sidebarRightTabs: { register: () => () => {} },
    slots: { inject: (_name, fn) => fn(), register: (slot, body) => { if (slot.name === "shell.overlay") RunBar = body; } },
  };
  plugin.apply(ctx);
  await tick();
  state.buttons = () => {
    const found = [];
    const walk = (node) => {
      if (node?.type === "button") found.push(node);
      node?.children?.forEach(walk);
    };
    walk(RunBar());
    return found;
  };
  state.labels = () => state.buttons().map((button) => button.children[0]).join(" ");
  return state;
}

test("shows only active runs that can be opened and marks a waiting one", async () => {
  const bar = await mount([
    run("bx-112610", { projectRoot: "/work/search-orion/.worktrees/bx-112610" }),
    run("dev-spec", { attention: true, projectRoot: "/work/cooks" }),
    run("done", { finished: true }),
    run("api-only", { can: { open: false } }),
  ]);
  assert.equal(bar.labels(), "SO CO");
  assert.deepEqual(bar.buttons().map((button) => button.props.className), ["", "wait"]);
});

test("runs keep their numbers when the list changes order", async () => {
  const bar = await mount([run("bx-101", A), run("bx-202", B)]);
  bar.rows = [run("bx-303", C), run("bx-202", B), run("bx-101", A)];
  bar.poll();
  await tick();
  assert.equal(bar.labels(), "AA BB CC");
  bar.rows = [run("bx-303", C), run("bx-202", B)];
  bar.poll();
  await tick();
  assert.equal(bar.labels(), "BB CC");
});

test("without the embedded browser a run opens in a Browser tab, by click and by shortcut", async () => {
  const bar = await mount([run("bx-101", A), run("bx-202", B)]);
  bar.buttons()[0].props.onClick();
  await tick();
  const second = bar.commands.get("dsh-afm.run2").resolve();
  assert.equal(second.status, "handled");
  second.run();
  await tick();
  assert.deepEqual(bar.opened, [
    ["browser", "http://127.0.0.1:9/bx-101-20261229-124638-9d0b"],
    ["browser", "http://127.0.0.1:9/bx-202-20261229-124638-9d0b"],
  ]);
  assert.equal(bar.commands.get("dsh-afm.run3").resolve().status, "pass");
  assert.equal(bar.commands.get("dsh-afm.fullscreen").resolve().status, "pass");
});
