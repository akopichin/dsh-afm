import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
  stat,
} from "node:fs/promises";
import { deleteCancelledRunFiles } from "../cancel.js";

async function fixture(t) {
  const home = await realpath(
    await mkdtemp(path.join(tmpdir(), "afm-cancel-")),
  );
  t.after(() => rm(home, { recursive: true, force: true }));
  const project = path.join(home, "project"),
    runs = path.join(project, ".afm", "runs"),
    id = "test-run",
    instance = "instance",
    launch = "a".repeat(64);
  const metadata = path.join(home, ".afm", "serve", "launches");
  await mkdir(metadata, { recursive: true });
  for (const dir of [
    path.join(runs, id),
    path.join(runs, "other"),
    path.join(project, ".worktrees", "branch"),
  ]) {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "marker"), "keep");
  }
  const receipt = {
    process_gone: true,
    run_id: id,
    instance_id: instance,
    launch_id: launch,
    cancel_requested_run_id: id,
    params: { project: "p" },
    runs_dir: runs,
  };
  await writeFile(
    path.join(metadata, launch + ".json"),
    JSON.stringify(receipt),
  );
  const row = {
    run_id: id,
    instance_id: instance,
    ownership: "managed",
    cancel_requested: true,
    launch: { launch_id: launch, state: "exited" },
  };
  const desktop = {
    home,
    host: { runs: async () => [row] },
    serveConfig: {
      read: async () => ({ projects: [{ id: "p", path: project }] }),
    },
  };
  return {
    project,
    runs,
    row,
    remove: () => deleteCancelledRunFiles(desktop, id, instance),
  };
}
test("deletes only the cancelled run's directory, including on retry", async (t) => {
  const { project, runs, remove } = await fixture(t);
  await remove();
  await remove();
  await assert.rejects(stat(path.join(runs, "test-run")), { code: "ENOENT" });
  for (const dir of [
    path.join(runs, "other"),
    path.join(project, ".worktrees", "branch"),
  ])
    assert.equal(await readFile(path.join(dir, "marker"), "utf8"), "keep");
});
test("refuses pending stops and redirected run directories", async (t) => {
  const { row, runs, remove, project } = await fixture(t);
  row.liveness = "active_orphaned";
  await assert.rejects(remove, /confirm/);
  await stat(path.join(runs, "test-run", "marker"));
  row.liveness = "exited";
  await rm(runs, { recursive: true });
  await symlink(path.join(project, ".worktrees"), runs);
  await assert.rejects(remove, /no longer matches/);
});
