import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { createSupervisor } from "../supervisor.js";

async function fixture(t, action, generate) {
  const directory = await mkdtemp(path.join(tmpdir(), "afm-council-"));
  const messages = [],
    calls = [],
    replies = [];
  const host = {
    tool: async (name, input) => {
      if (name === "afm_run_status")
        return { pending_actions: [action], stages: [], run_status: "running" };
      assert.equal(name, "afm_interaction_reply");
      replies.push(input);
    },
  };
  const ctx = {
    agentDefaultModel: {
      currentSelection: () => ({ provider: "local", model: "supervisor" }),
    },
    llm: {
      async *stream(request) {
        calls.push(request);
        yield { type: "text-delta", text: await generate(request) };
      },
    },
    sessionController: { prompt: async (p) => messages.push(p) },
  };
  const service = await createSupervisor(
    ctx,
    { host },
    { directory, intervalMs: 600000 },
  );
  t.after(async () => {
    service.close();
    await rm(directory, { recursive: true, force: true });
  });
  return { service, messages, calls, replies };
}
const question = {
  id: "first",
  stage_id: "design",
  question_id: "q1",
  phase: "planning",
  question: "Which migration?",
  allowed_actions: ["reply"],
};
test("seven members review each other and issue one proposal to the originating chat", async (t) => {
  const { service, messages, calls, replies } = await fixture(
    t,
    question,
    () => "go gradually",
  );
  await service.configure("run", {
    mode: "council",
    session: "s1",
    models: Array.from({ length: 7 }, (_, i) => "local/m" + i),
  });
  await service.poll();
  await service.poll();
  assert.equal(calls.length, 15);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].sessionId, "s1");
  assert.equal(replies.length, 0);
});
test("changing policy while a model is thinking invalidates its automatic reply", async (t) => {
  let started, finish;
  const began = new Promise((r) => {
      started = r;
    }),
    done = new Promise((r) => {
      finish = r;
    });
  const { service, replies, messages } = await fixture(
    t,
    question,
    async () => {
      started();
      await done;
      return '{"action":"reply","answer":"yes"}';
    },
  );
  await service.configure("run", { mode: "solo", session: "s1" });
  const pending = service.poll();
  await began;
  await service.configure("run", { mode: "ask" });
  finish();
  await pending;
  await service.poll();
  assert.equal(replies.length, 0);
  assert.equal(messages.length, 1);
});
test("mandatory approval goes to the user in solo mode", async (t) => {
  const { service, replies, messages, calls } = await fixture(
    t,
    {
      id: "approve-1",
      type: "approval",
      stage_id: "plan",
      allowed_actions: ["approve"],
    },
    () => assert.fail(),
  );
  await service.configure("run", { mode: "solo", session: "s1" });
  await service.poll();
  assert.equal(calls.length, 0);
  assert.equal(replies.length, 0);
  assert.match(messages[0].content[0].text, /approval/);
});
