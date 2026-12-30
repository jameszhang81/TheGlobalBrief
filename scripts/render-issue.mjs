#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeSourceDiversity,
  getBeijingDateInfo,
  normalizeBriefData,
  rebuildSiteFiles,
  renderBriefHtml,
  renderBriefMarkdown,
  validateWeatherCoverage,
} from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = {
    inputPath: "",
    date: "",
    model: "",
    focus: "",
    docsDir: path.join(repoRoot, "docs"),
    allowSourceSkew: false,
    skipWeatherCheck: false,
  };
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
    } else if (token === "--allow-source-skew") {
      args.allowSourceSkew = true;
    } else if (token === "--skip-weather-check") {
      args.skipWeatherCheck = true;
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

  // 1. Enforce <= 40% single-source diversity limit
  const diversity = analyzeSourceDiversity(data);
  if (diversity.violations.length > 0 && !opts.allowSourceSkew) {
    console.error("[ERROR] 信源集中度超标：单一信息源不得超过全篇幅的 40%！");
    for (const v of diversity.violations) {
      console.error(`  - ${v.source}: ${v.count}/${diversity.total} (${(v.ratio * 100).toFixed(1)}%) > 40%`);
    }
    console.error("当前信源分布：");
    for (const b of diversity.breakdown) {
      console.error(`  - ${b.source}: ${b.count}/${diversity.total} (${(b.ratio * 100).toFixed(1)}%)`);
    }
    console.error("请将部分条目替换为 Reuters、AP、Bloomberg、FT、BBC、新华社、财新等其他主流严肃媒体后重新运行渲染。");
    process.exit(2);
  }

  // 2. Enforce 6-city weather coverage
  const weatherCheck = validateWeatherCoverage(data);
  if (!weatherCheck.ok && !opts.skipWeatherCheck) {
    console.error(`[ERROR] 缺少当日天气预报城市：${weatherCheck.missing.join("、")}`);
    console.error("请补齐全部 6 城（上海、巴黎、伦敦、东京、纽约、芝加哥）当日天气预报后重新运行渲染。");
    process.exit(3);
  }

  const issueDir = path.join(opts.docsDir, "issues", data.date);
  fs.mkdirSync(issueDir, { recursive: true });

  const jsonPath = path.join(issueDir, "brief.json");
  const mdPath = path.join(issueDir, "brief.md");
  const htmlPath = path.join(issueDir, "brief.html");

  fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf8");
  fs.writeFileSync(mdPath, renderBriefMarkdown(data), "utf8");
  fs.writeFileSync(htmlPath, renderBriefHtml(data, { isRootIndex: false }), "utf8");

  const issues = rebuildSiteFiles(opts.docsDir);

  const topSource = diversity.breakdown[0];
  console.log(`Rendered issue ${data.date} (${diversity.total} stories, model=${data.modelId}).`);
  if (topSource) {
    console.log(`- Source diversity OK: top outlet is ${topSource.source} (${topSource.count}/${diversity.total}, ${(topSource.ratio * 100).toFixed(1)}% <= 40%).`);
  }
  console.log(`- Weather OK: ${data.weather ? data.weather.cities.map((c) => c.city).join("、") : "skipped"}.`);
  console.log(`- HTML: ${htmlPath}`);
  console.log(`- Markdown: ${mdPath}`);
  console.log(`- Archive updated: ${issues.length} issue(s) total.`);
}

main();
