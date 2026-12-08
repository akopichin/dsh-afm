const terminal = new Set(["finished", "failed", "interrupted"]);
const pendingLaunch = new Set(["accepted", "starting", "uncertain", "ready"]);

export function orderRuns(rows) {
  const active = [],
    pending = [],
    finished = [];
  for (const row of rows) {
    const ended =
      terminal.has(row.status) ||
      (row.state === "finished" && !pendingLaunch.has(row.launchState));
    const group = ended ? finished : row.apiLive ? active : pending;
    group.push({ ...row, finished: ended });
  }
  return [...active, ...pending, ...finished];
}
