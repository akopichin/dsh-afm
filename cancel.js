import path from "node:path";
import { readFile, realpath, rm } from "node:fs/promises";

export async function deleteCancelledRunFiles(desktop, id, instance) {
  if (
    typeof id !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(id) ||
    !instance
  )
    throw Error("Invalid run identity.");
  const rows = await desktop.host.runs();
  const run = rows.find(
    (row) => row.run_id === id && row.instance_id === instance,
  );
  const launch = run?.launch?.launch_id;
  if (
    !run?.cancel_requested ||
    run.ownership !== "managed" ||
    run.launch?.state !== "exited" ||
    ![undefined, "", "exited"].includes(run.liveness) ||
    !/^[a-f0-9]{64}$/.test(launch) ||
    rows.some(
      (row) =>
        row.run_id === id &&
        ["active", "active_orphaned"].includes(row.liveness),
    )
  )
    throw Error("Wait for AFM to confirm that this run has stopped.");

  const receiptPath = path.join(
    desktop.home,
    ".afm",
    "serve",
    "launches",
    launch + ".json",
  );
  const receipt = JSON.parse(await readFile(receiptPath, "utf8"));
  if (
    receipt.process_gone !== true ||
    receipt.run_id !== id ||
    receipt.instance_id !== instance ||
    receipt.launch_id !== launch ||
    receipt.cancel_requested_run_id !== id
  )
    throw Error("AFM could not verify the stopped run.");

  const config = await desktop.serveConfig.read();
  const project = config.projects.find((p) => p.id === receipt.params?.project);
  if (!project || !path.isAbsolute(project.path))
    throw Error("The original project is unavailable.");
  const root = path.join(await realpath(project.path), ".afm", "runs");
  if (
    !path.isAbsolute(receipt.runs_dir || "") ||
    (await realpath(receipt.runs_dir)) !== root ||
    (await realpath(root)) !== root
  )
    throw Error("The saved run directory no longer matches its project.");

  // Only the directory for this run is removed. The checkout may contain the user's work.
  await rm(path.join(root, id), { recursive: true, force: true });
  return true;
}
