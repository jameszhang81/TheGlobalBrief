#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rebuildSiteFiles } from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const docsDir = path.join(repoRoot, "docs");

const issues = rebuildSiteFiles(docsDir);
console.log(`Rebuilt docs/index.html and docs/archive.html (${issues.length} issue(s)).`);
