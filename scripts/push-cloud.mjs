#!/usr/bin/env node
/**
 * Cloud-safe publisher for TheGlobalBrief.
 * 1. Commits any pending changes under docs/.
 * 2. Tries standard `git push origin main`.
 * 3. If `git push` fails (e.g. HTTP 403 in unattended cloud sandboxes),
 *    automatically falls back to `gh api` Git Data API to create an atomic
 *    commit directly on `main` and trigger GitHub Pages deployment.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function runCmd(cmd, args, { input = undefined, allowFail = false } = {}) {
  const res = spawnSync(cmd, args, {
    cwd: repoRoot,
    encoding: "utf8",
    input,
  });
  if (res.status !== 0 && !allowFail) {
    const errText = (res.stderr || res.stdout || "").trim();
    throw new Error(`${cmd} ${args.join(" ")} failed (exit ${res.status}): ${errText}`);
  }
  return res;
}

function parseRepoSlug() {
  const res = runCmd("git", ["remote", "get-url", "origin"], { allowFail: true });
  const raw = (res.stdout || "").trim();
  const match = raw.match(/github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?$/i);
  if (match) {
    return { owner: match[1], repo: match[2] };
  }
  return { owner: "jameszhang81", repo: "TheGlobalBrief" };
}

function ghApiJson(endpoint, { method = "GET", body = null } = {}) {
  const args = ["api", endpoint];
  if (method !== "GET") {
    args.push("--method", method);
  }
  let input;
  if (body !== null) {
    args.push("--input", "-");
    input = JSON.stringify(body);
  }
  const res = runCmd("gh", args, { input });
  return JSON.parse(res.stdout);
}

function publishViaGhApi(commitMessage) {
  const ghCheck = runCmd("gh", ["--version"], { allowFail: true });
  if (ghCheck.status !== 0) {
    throw new Error("`gh` CLI is not available in this environment for fallback publishing.");
  }

  const { owner, repo } = parseRepoSlug();
  console.log(`[Fallback] Attempting atomic publish to ${owner}/${repo} (main) via gh api...`);

  const refData = ghApiJson(`repos/${owner}/${repo}/git/ref/heads/main`);
  const remoteSha = refData?.object?.sha;
  if (!remoteSha) {
    throw new Error("Could not resolve remote heads/main SHA via gh api.");
  }

  const remoteCommit = ghApiJson(`repos/${owner}/${repo}/git/commits/${remoteSha}`);
  const baseTreeSha = remoteCommit?.tree?.sha;
  if (!baseTreeSha) {
    throw new Error("Could not resolve base tree SHA via gh api.");
  }

  // Find all files under docs/ changed between origin/main (or remoteSha) and HEAD
  let diffRes = runCmd("git", ["diff", "--name-status", "origin/main..HEAD", "--", "docs/"], {
    allowFail: true,
  });
  if (diffRes.status !== 0 || !diffRes.stdout.trim()) {
    diffRes = runCmd("git", ["show", "--pretty=", "--name-status", "HEAD", "--", "docs/"], {
      allowFail: true,
    });
  }

  const lines = (diffRes.stdout || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    console.log("[Fallback] No changed files under docs/ to upload.");
    return;
  }

  const treeEntries = [];
  for (const line of lines) {
    const parts = line.split(/\t+/);
    const status = parts[0];
    if (status.startsWith("D")) {
      const delPath = parts[1];
      treeEntries.push({
        path: delPath.replace(/\\/g, "/"),
        mode: "100644",
        type: "blob",
        sha: null,
      });
    } else {
      const filePath = (status.startsWith("R") ? parts[2] : parts[1]).replace(/\\/g, "/");
      const absPath = path.join(repoRoot, filePath);
      if (!fs.existsSync(absPath)) continue;
      const contentB64 = fs.readFileSync(absPath).toString("base64");
      const blob = ghApiJson(`repos/${owner}/${repo}/git/blobs`, {
        method: "POST",
        body: { content: contentB64, encoding: "base64" },
      });
      treeEntries.push({
        path: filePath,
        mode: "100644",
        type: "blob",
        sha: blob.sha,
      });
    }
  }

  if (treeEntries.length === 0) {
    console.log("[Fallback] No valid tree entries generated.");
    return;
  }

  const newTree = ghApiJson(`repos/${owner}/${repo}/git/trees`, {
    method: "POST",
    body: {
      base_tree: baseTreeSha,
      tree: treeEntries,
    },
  });

  const newCommit = ghApiJson(`repos/${owner}/${repo}/git/commits`, {
    method: "POST",
    body: {
      message: commitMessage,
      tree: newTree.sha,
      parents: [remoteSha],
    },
  });

  ghApiJson(`repos/${owner}/${repo}/git/refs/heads/main`, {
    method: "PATCH",
    body: {
      sha: newCommit.sha,
      force: false,
    },
  });

  console.log(`[Fallback OK] Published ${treeEntries.length} file(s) to ${owner}/${repo}@main (${newCommit.sha.slice(0, 7)}) via gh api!`);
  console.log("Live URL: https://jameszhang81.github.io/TheGlobalBrief/");
}

function main() {
  const message = process.argv.slice(2).join(" ").trim() || "chore(brief): publish daily brief";

  runCmd("git", ["add", "docs/"]);
  const hasStaged = runCmd("git", ["diff", "--cached", "--quiet"], { allowFail: true }).status !== 0;
  if (hasStaged) {
    runCmd("git", ["commit", "-m", message]);
  }

  const pushRes = runCmd("git", ["push", "origin", "main"], { allowFail: true });
  if (pushRes.status === 0) {
    if (pushRes.stdout) process.stdout.write(pushRes.stdout);
    if (pushRes.stderr) process.stderr.write(pushRes.stderr);
    console.log("Published via git push! Live URL: https://jameszhang81.github.io/TheGlobalBrief/");
    return;
  }

  console.warn(`[WARN] git push origin main failed (exit ${pushRes.status}): ${(pushRes.stderr || pushRes.stdout || "").trim()}`);
  try {
    publishViaGhApi(message);
  } catch (fallbackErr) {
    console.error(`[ERROR] Both git push and gh api fallback failed: ${fallbackErr.message}`);
    console.error("请前往 antigravity.google.com → Automations 点击右上角「Refresh all credentials」刷新 GitHub 写入权限。");
    process.exit(1);
  }
}

main();
