#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function detectWindowsSystemProxy() {
  if (process.platform !== "win32") return "";
  const enableRes = spawnSync(
    "reg.exe",
    ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings", "/v", "ProxyEnable"],
    { encoding: "utf8", windowsHide: true },
  );
  if (enableRes.status !== 0 || !/0x1\b/i.test(enableRes.stdout || "")) {
    return "";
  }
  const serverRes = spawnSync(
    "reg.exe",
    ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings", "/v", "ProxyServer"],
    { encoding: "utf8", windowsHide: true },
  );
  if (serverRes.status !== 0) return "";
  const match = (serverRes.stdout || "").match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i);
  if (!match?.[1]) return "";
  let raw = match[1].trim();
  if (raw.includes("=")) {
    const httpsEntry = raw.split(";").find((p) => p.toLowerCase().startsWith("https="));
    const httpEntry = raw.split(";").find((p) => p.toLowerCase().startsWith("http="));
    raw = (httpsEntry || httpEntry || "").split("=")[1] || "";
  }
  if (!raw) return "";
  return /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
}

function getProxyArgs() {
  const envProxy = (process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || "").trim();
  const proxy = envProxy || detectWindowsSystemProxy();
  if (!proxy) return [];
  return ["-c", `http.proxy=${proxy}`, "-c", `https.proxy=${proxy}`];
}

function runGit(args, { useProxy = false, allowFail = false } = {}) {
  const fullArgs = [...(useProxy ? getProxyArgs() : []), ...args];
  const res = spawnSync("git", fullArgs, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: "inherit",
  });
  if (res.status !== 0 && !allowFail) {
    process.exit(res.status || 1);
  }
  return res.status === 0;
}

function hasStagedChanges() {
  const res = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: repoRoot });
  return res.status !== 0;
}

function main() {
  const [action = "status", ...rest] = process.argv.slice(2);

  if (action === "pull") {
    runGit(["pull", "--rebase", "origin", "main"], { useProxy: true });
    return;
  }

  if (action === "publish") {
    const message = rest.join(" ").trim() || "chore(brief): update published daily brief";
    runGit(["add", "docs/"]);
    if (hasStagedChanges()) {
      runGit(["commit", "-m", message]);
    } else {
      console.log("No new changes in docs/ to commit.");
    }
    runGit(["pull", "--rebase", "origin", "main"], { useProxy: true });
    runGit(["push", "origin", "main"], { useProxy: true });
    console.log("Published! Live URL: https://jameszhang81.github.io/TheGlobalBrief/");
    return;
  }

  if (action === "status") {
    runGit(["status", "-sb"]);
    return;
  }

  console.error("Usage: node scripts/sync-git.mjs <pull|publish|status> [commit message]");
  process.exit(1);
}

main();
