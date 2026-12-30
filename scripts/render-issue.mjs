#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getBeijingDateInfo,
  normalizeBriefData,
  rebuildSiteFiles,
  renderBriefHtml,
  renderBriefMarkdown,
} from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = { inputPath: "", date: "", model: "", focus: "", docsDir: path.join(repoRoot, "docs") };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--date" && argv[i + 1]) {
      args.date = argv[++i];
    } else if (token === "--model" && argv[i + 1]) {
      args.model = argv[++i];
    } else if (token === "--focus" && argv[i + 1]) {
      args.focus = argv[++i];
    } else if (token === "--docs-dir" && argv[i + 1]) {
      args.docsDir = path.resolve(argv[++i]);
    } else if (!token.startsWith("--") && !args.inputPath) {
      args.inputPath = path.resolve(token);
    }
  }
  return args;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.inputPath) {
    console.error("Usage: node scripts/render-issue.mjs <path-to-brief.json> [--date YYYY-MM-DD] [--model <model_id>] [--focus <text>]");
    process.exit(1);
  }
  if (!fs.existsSync(opts.inputPath)) {
    console.error(`Input file not found: ${opts.inputPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(opts.inputPath, "utf8"));
  const folderDateMatch = opts.inputPath.match(/(\d{4}-\d{2}-\d{2})/);
  const dateInfo = getBeijingDateInfo(opts.date || raw.date || folderDateMatch?.[1] || "");

  const data = normalizeBriefData(raw, {
    dateInfo,
    modelId: opts.model || raw.modelId || raw.model_id || "",
    customFocus: opts.focus || raw.customFocus || raw.custom_focus || "",
  });

  const issueDir = path.join(opts.docsDir, "issues", data.date);
  fs.mkdirSync(issueDir, { recursive: true });

  const jsonPath = path.join(issueDir, "brief.json");
  const mdPath = path.join(issueDir, "brief.md");
  const htmlPath = path.join(issueDir, "brief.html");

  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf8");
  fs.writeFileSync(mdPath, renderBriefMarkdown(data), "utf8");
  fs.writeFileSync(htmlPath, renderBriefHtml(data, { isRootIndex: false }), "utf8");

  const issues = rebuildSiteFiles(opts.docsDir);

  const totalStories =
    1 +
    data.lead.side_items.length +
    data.sections.geopolitics.length +
    data.sections.markets.length +
    data.sections.tech.length +
    data.sections.society.length;

  console.log(`Rendered issue ${data.date} (${totalStories} stories, model=${data.modelId}).`);
  console.log(`- HTML: ${htmlPath}`);
  console.log(`- Markdown: ${mdPath}`);
  console.log(`- Archive updated: ${issues.length} issue(s) total.`);
}

main();
