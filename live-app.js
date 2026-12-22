import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const localAddress = (address) => address === "localhost" || address === "127.0.0.1" || address === "::1" || address === "[::1]";

export function appURLForRun(apiUrl, containers) {
  let dashboard;
  try {
    dashboard = new URL(apiUrl);
  } catch {
    return null;
  }
  if (dashboard.protocol !== "http:" || !localAddress(dashboard.hostname) || !dashboard.port)
    return null;
  const matches = [];
  for (const ports of containers) {
    if (!ports || typeof ports !== "object") continue;
    const entries = Object.entries(ports).flatMap(([containerPort, bindings]) =>
      (bindings || []).filter((binding) => localAddress(binding.HostIp) && /^\d+$/.test(binding.HostPort || ""))
        .map((binding) => ({ containerPort, hostPort: binding.HostPort })),
    );
    if (!entries.some(({ hostPort }) => hostPort === dashboard.port)) continue;
    const candidates = entries.filter(({ hostPort }) => hostPort !== dashboard.port);
    const preferred = candidates.filter(({ containerPort }) => containerPort === "18080/tcp");
    const app = preferred.length === 1 ? preferred[0] : candidates.length === 1 ? candidates[0] : null;
    if (app) matches.push(`http://127.0.0.1:${app.hostPort}/`);
  }
  return matches.length === 1 ? matches[0] : null;
}

export async function discoverLiveApps(rows, { run = exec, request = fetch } = {}) {
  const active = rows.filter((row) => row.origin === "desktop" && row.apiLive && row.mode === "dashboard" && row.apiUrl);
  if (!active.length) return rows;
  let containers;
  try {
    const { stdout } = await run("docker", ["ps", "-q"], { timeout: 3000, maxBuffer: 100_000 });
    const ids = stdout.trim().split(/\s+/).filter((id) => /^[a-f0-9]{12,64}$/.test(id));
    if (!ids.length) return rows;
    const inspected = await run("docker", ["inspect", "--format", "{{json .NetworkSettings.Ports}}", ...ids], {
      timeout: 5000, maxBuffer: 2_000_000,
    });
    containers = inspected.stdout.trim().split("\n").map((line) => JSON.parse(line));
  } catch {
    return rows; // Docker is optional; don't break the Runs panel.
  }
  return Promise.all(rows.map(async (row) => {
    if (!active.includes(row)) return row;
    const liveApp = appURLForRun(row.apiUrl, containers);
    if (!liveApp) return row;
    try {
      const response = await request(liveApp, { signal: AbortSignal.timeout(1500), redirect: "manual" });
      return (response.status >= 200 && response.status < 400) || response.status === 401 || response.status === 403
        ? { ...row, liveApp } : row;
    } catch {
      return row;
    }
  }));
}
