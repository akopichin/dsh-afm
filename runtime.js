import path from "node:path";
import os from "node:os";
import {
  access,
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { constants } from "node:fs";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const exec = promisify(execFile);
export const root = path.dirname(fileURLToPath(import.meta.url));
export const data = path.join(root, ".runtime");
const dirs = [
  ...new Set(
    [
      ...(process.env.PATH || "").split(path.delimiter),
      path.join(os.homedir(), "homebrew/bin"),
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/usr/bin",
      "/bin",
      "/Applications/Docker.app/Contents/Resources/bin",
    ].filter((x) => path.isAbsolute(x)),
  ),
];
export async function environment() {
  return {
    ...process.env,
    PATH: dirs.join(path.delimiter),
    AFM_DESKTOP_MANAGED_RUNTIME: "1",
  };
}
export async function hostEnvironment() {
  const env = await environment();
  if (process.platform === "darwin" && !env.AFM_CHROME_EXECUTABLE) {
    const wrapper = path.join(root, "headless-chrome.sh");
    await access(wrapper, constants.X_OK);
    env.AFM_CHROME_EXECUTABLE = wrapper;
  }
  return env;
}
export async function executable(name) {
  if (name === "afm") {
    let release;
    try {
      release = JSON.parse(
        await readFile(path.join(data, "release.json"), "utf8"),
      );
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    if (release) {
      if (!/^v\d+\.\d+\.\d+$/.test(release.tag))
        throw Error("Invalid local AFM release record");
      const binary = path.join(data, release.tag, "afm");
      await access(binary, constants.X_OK);
      return binary;
    }
  }
  for (const dir of dirs) {
    const p = path.join(dir, name);
    try {
      await access(p, constants.X_OK);
      return p;
    } catch {}
  }
  throw Error(name + " executable unavailable");
}
export async function installed() {
  try {
    const binary = await executable("afm");
    return {
      binary,
      version: (await exec(binary, ["--version"])).stdout.trim(),
    };
  } catch {
    return { binary: null, version: null };
  }
}
const releases = "https://api.github.com/repos/akopichin/afm/releases/latest";
async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw Error("Download failed: HTTP " + response.status);
  return response;
}
export async function install(progress) {
  progress("Checking the latest stable release");
  const release = await (await download(releases)).json(),
    tag = release.tag_name;
  if (release.draft || release.prerelease || !/^v\d+\.\d+\.\d+$/.test(tag))
    throw Error("Invalid stable release");
  if (!["darwin", "linux"].includes(process.platform))
    throw Error("Automatic installation supports macOS and Linux.");
  const arch = { arm64: "arm64", x64: "amd64" }[process.arch];
  const name = "afm_" + process.platform + "_" + arch + ".tar.gz";
  const asset = (n) => {
    const a = release.assets.find((x) => x.name === n);
    if (!a) throw Error("Missing release asset " + n);
    return a.browser_download_url;
  };
  await mkdir(data, { recursive: true, mode: 0o700 });
  const dir = await mkdtemp(path.join(data, ".install-"));
  try {
    progress("Downloading AFM " + tag + " and verifying its SHA-256 checksum");
    const sums = await (await download(asset("checksums.txt"))).text();
    const expected = sums
      .split(/\r?\n/)
      .map((s) => s.trim().split(/\s+\*?/))
      .find((x) => x[1] === name)?.[0];
    const bytes = Buffer.from(
      await (await download(asset(name))).arrayBuffer(),
    );
    if (createHash("sha256").update(bytes).digest("hex") !== expected)
      throw Error("Checksum mismatch for " + name);
    const archive = path.join(dir, "archive");
    await writeFile(archive, bytes);
    const entries = (await exec("tar", ["-tzf", archive])).stdout
      .trim()
      .split("\n");
    const entry = entries.find((x) => /^(?:\.\/)?afm$/.test(x));
    if (!entry) throw Error("CLI missing from release archive");
    const binary = path.join(dir, "afm");
    await exec("tar", ["-xzf", archive, "-C", dir, entry]);
    await chmod(binary, 0o755);
    const version = (await exec(binary, ["--version"])).stdout.trim();
    if (!version.split(/\s+/).some((s) => s.replace(/^v/, "") === tag.slice(1)))
      throw Error("Unexpected CLI version: " + version);
    const image = "akopichin/afm:" + tag;
    progress("Docker pull " + image);
    const docker = await executable("docker"),
      env = await environment();
    delete env.DOCKER_DEFAULT_PLATFORM;
    await exec(docker, ["pull", image], {
      env,
      timeout: 900000,
      maxBuffer: 8e6,
    });
    await exec(docker, ["image", "inspect", image, "--format", "{{.Id}}"], {
      env,
    });
    const releaseDir = path.join(data, tag);
    await mkdir(releaseDir, { recursive: true, mode: 0o700 });
    await rename(binary, path.join(releaseDir, "afm"));
    const config = path.join(dir, "release.json");
    await writeFile(config, JSON.stringify({ tag, image }));
    await rename(config, path.join(data, "release.json"));
    progress(version + " · " + image);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
