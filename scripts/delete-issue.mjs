#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rebuildSiteFiles } from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const docsDir = path.join(repoRoot, "docs");

const date = (process.argv[2] || "").trim();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error("Usage: node scripts/delete-issue.mjs YYYY-MM-DD");
  process.exit(1);
}

const targetDir = path.join(docsDir, "issues", date);
if (!fs.existsSync(targetDir)) {
  console.error(`Issue folder not found: ${targetDir}`);
  process.exit(1);
}

fs.rmSync(targetDir, { recursive: true, force: true });
const remaining = rebuildSiteFiles(docsDir);
console.log(`Deleted issue ${date}. Rebuilt index.html and archive.html (${remaining.length} issue(s) remaining).`);
