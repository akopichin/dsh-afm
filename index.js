import { orderRuns } from "./runs.js";
import { discoverLiveApps } from "./live-app.js";
import { deleteCancelledRunFiles } from "./cancel.js";
import path from "node:path";
import os from "node:os";
import { readdirSync, readFileSync } from "node:fs";
import { realpath } from "node:fs/promises";
import desktopModule from "./vendor/desktop.cjs";
import {
  root,
  environment,
  hostEnvironment,
  executable,
  installed,
  install,
} from "./runtime.js";
import { createSupervisor, validatePolicy } from "./supervisor.js";

export const name = "dsh-afm-plugin";
export const inject = [
  "webServer",
  "connection",
  "skills",
  "tools",
  "llm",
  "agentDefaultModel",
  "sessionController",
  "sessions",
];
const catalog = "https://github.com/akopichin/afm-pipelines";
const skillDir = path.join(root, "skills");
export const skills = readdirSync(skillDir).map((file) => {
  const [description, ...body] = readFileSync(
    path.join(skillDir, file),
    "utf8",
  ).split("\n");
  return {
    name: path.basename(file, ".md"),
    description,
    content: body.join("\n").trim(),
    source: name,
  };
});
export async function apply(ctx) {
  const desktop = new desktopModule.Desktop({
    home: os.homedir(),
    binary: () => executable("afm"),
    environment,
    hostEnv: hostEnvironment,
  });
  const supervisor = await createSupervisor(ctx, desktop);
  ctx.effect(() => () => {
    supervisor.close();
    desktop.close().catch(() => {});
  });
  for (const s of skills) ctx.skills.register(s);
  let setup = { busy: false, message: "" };
  async function start(a) {
    const policy = {
      mode: a.supervision || "auto",
      models: a.models || [],
      session: a.session,
      goal: a.task,
    };
    validatePolicy(policy);
    const launch = await desktop.runs.start(a);
    const ready = await desktop.runs.waitForLaunch(launch);
    if (ready.run_id && !supervisor.records[ready.run_id])
      await supervisor.configure(ready.run_id, policy);
    return ready;
  }
  const commands = {
    async home() {
      return {
        projects: await desktop.projects.list(),
        sources: await desktop.sources.list(),
        runtime: await installed(),
        setup,
        skills,
      };
    },
    async project(a) {
      return desktop.projectDetails(a.id);
    },
    async addProject(a) {
      if (!path.isAbsolute(a.path))
        throw Error("Enter an absolute project path.");
      return desktop.projects.add(a.path);
    },
    async addSource(a) {
      const location =
        a.location === "@catalog"
          ? catalog
          : a.location === "@example"
            ? path.join(root, "pipelines")
            : a.location;
      if (
        !location ||
        !(
          /^(https?:\/\/|ssh:\/\/|git@|file:\/\/)/.test(location) ||
          path.isAbsolute(location)
        )
      )
        throw Error("Enter an absolute folder or Git URL.");
      if (/^https?:\/\//.test(location)) {
        const u = new URL(location);
        if (u.username || u.password || u.search || u.hash)
          throw Error("Use your Git credential helper and @ref syntax.");
      }
      return desktop.sources.add({ location });
    },
    refresh: (a) => desktop.sources.refresh(a.id),
    remove: (a) => desktop.sources.remove(a.id),
    preview: (a) => desktop.runs.preview(a),
    start,
    attach: ({ endpoint }) => {
      const address = String(endpoint ?? "").trim();
      return desktop.runs.attach(
        /^(localhost|127\.0\.0\.1|\[::1\]):\d/i.test(address)
          ? "http://" + address
          : address,
      );
    },
    async list() {
      const ordered = orderRuns(await desktop.runs.list()).map((row) => ({
        ...row,
        session: supervisor.records[row.runId]?.session || null,
      }));
      const rows = await discoverLiveApps(ordered);
      return Promise.all(
        rows.map(async (row) => {
          if (!row.apiLive || row.status !== "running") return row;
          try {
            const status = await desktop.host.tool("afm_run_status", {
              run_id: row.runId,
            });
            const stages = status.stages || [];
            return {
              ...row,
              progress: {
                done: stages.filter((s) => s.status === "done").length,
                total: stages.length,
                stages: stages
                  .filter((s) => status.active_stages?.includes(s.id))
                  .map((s) => s.name || s.id),
                question: status.pending_actions?.[0]?.question,
              },
            };
          } catch {
            return row;
          }
        }),
      );
    },
    async cancelRun(a) {
      const result = await desktop.runs.cancel(a.id, a.instance);
      await supervisor.stop(a.id);
      return result;
    },
    deleteCancelledRunFiles: (a) =>
      deleteCancelledRunFiles(desktop, a.id, a.instance),
    open: (a) => desktop.runs.open(a.id, a.instance),
    status: (a) => desktop.host.tool("afm_run_status", { run_id: a.id }),
    async policy(a) {
      await supervisor.configure(a.id, a);
      return true;
    },
    settings: (a) => supervisor.records[a.id] || { mode: "ask", models: [] },
    async reply(a) {
      const s = await commands.status(a);
      const q = s.pending_actions.find(
        (q) => q.id === a.question && q.question_id,
      );
      if (!q) throw Error("This question has closed.");
      return supervisor.reply(a.id, q, a.answer);
    },
    async models() {
      return (
        await Promise.all(
          ctx.llm
            .listProviders()
            .map(async (p) =>
              (await ctx.llm.listModels(p.id).catch(() => [])).map(
                (m) => p.id + "/" + m.id,
              ),
            ),
        )
      ).flat();
    },
    setup() {
      if (!setup.busy) {
        setup = { busy: true, message: "Starting" };
        install((message) => {
          setup.message = message;
        })
          .catch((e) => {
            setup.message = e.message;
          })
          .finally(() => {
            setup.busy = false;
          });
      }
      return setup;
    },
    restartHost: () => desktop.host.restart({ confirmExternal: true }),
    setupStatus: () => setup,
  };
  ctx.effect(() =>
    ctx.webServer.register({
      kind: "exact",
      path: "/afm-plugin/api",
      handler: async (req, res, peer) => {
        // DSH 0.3 admits the request itself; there admit() needs a service this plugin does not inject.
        const auth = peer ? { peer } : ctx.connection.admit(req);
        if (
          auth.peer?.principal?.kind !== "owner" ||
          req.method !== "POST" ||
          req.headers["x-dsh-afm"] !== "1"
        ) {
          res.writeHead(auth.rejection || 403);
          res.end();
          return;
        }
        try {
          let size = 0;
          const chunks = [];
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 128000) throw Error("Request too large");
            chunks.push(chunk);
          }
          const { action, args = {} } = JSON.parse(
            Buffer.concat(chunks).toString(),
          );
          if (!Object.hasOwn(commands, action))
            throw Error("Unknown AFM operation");
          const value = await commands[action](args);
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ value }));
        } catch (e) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: e.message, code: e.code }));
        }
      },
    }),
  );
  function tool(name, description, properties, required, work) {
    ctx.tools.register({
      name,
      description,
      parameters: {
        type: "object",
        properties,
        required,
        additionalProperties: false,
      },
      output: {
        schema: { type: "object", additionalProperties: true },
        render: (_a, v) => [{ type: "text", text: JSON.stringify(v) }],
      },
      async execute(args, exec) {
        const session = exec.agent?.session;
        if (!session) throw Error("Open a DSH session first.");
        const cwd = session.header.cwd
          ? await realpath(session.header.cwd).catch(() => null)
          : null;
        const project = (await desktop.projects.list()).find(
          (p) => p.path === cwd,
        );
        if (!project && ["afm_library", "afm_start"].includes(name))
          throw Error(
            "Add the chat workspace as a project in the AFM panel first.",
          );
        return {
          result: await work(args, project, session.id ?? session.header.id),
        };
      },
    });
  }
  const str = { type: "string" };
  tool(
    "afm_library",
    "List AFM project flows and pipeline IDs.",
    {},
    [],
    async (_, p) => {
      const d = await desktop.projectDetails(p.id);
      return { flows: d.flows, sources: d.sources };
    },
  );
  tool(
    "afm_start",
    "Start the selected AFM flow or pipeline on explicit user request. Reuse requestId on retry.",
    {
      requestId: str,
      kind: { enum: ["Flow", "Pipeline"], type: "string" },
      file: str,
      task: str,
      explicit: { type: "string", enum: ["current", "branch", "worktree"] },
      branch: str,
      worktree: str,
    },
    ["requestId", "kind", "file", "task"],
    (a, p, session) => start({ ...a, projectId: p.id, session }),
  );
  async function visibleRuns(project, session) {
    const projectRuns = project
      ? await desktop.runs.forProject(project.id)
      : [];
    const ids = new Set(projectRuns.map((r) => r.runId));
    const linked = (await desktop.runs.list()).filter(
      (r) =>
        session &&
        supervisor.records[r.runId]?.session === session &&
        !ids.has(r.runId),
    );
    return [...projectRuns, ...linked];
  }
  async function scopedRun(id, p, session) {
    if (!(await visibleRuns(p, session)).some((r) => r.runId === id))
      throw Error("Run outside this session and project.");
  }
  tool(
    "afm_status",
    "Read AFM run states and pending questions in this project.",
    { id: str },
    [],
    async (a, p, session) => {
      if (!a.id) return visibleRuns(p, session);
      await scopedRun(a.id, p, session);
      return commands.status(a);
    },
  );
  tool(
    "afm_reply",
    "Relay the human reply to the exact pending AFM question.",
    { id: str, question: str, answer: str },
    ["id", "question", "answer"],
    async (a, p, session) => {
      await scopedRun(a.id, p, session);
      return commands.reply(a);
    },
  );
}
