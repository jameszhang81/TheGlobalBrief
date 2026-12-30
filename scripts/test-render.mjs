#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const tmpDir = path.join(repoRoot, "tmp-test");

fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(tmpDir, { recursive: true });

const validWeather = {
  date_label: "2026年12月30日 当日预报",
  cities: [
    { city: "上海", condition: "多云", temp: "5°C / 12°C", note: "东北风3级" },
    { city: "巴黎", condition: "小雨", temp: "3°C / 8°C", note: "湿冷微风" },
    { city: "伦敦", condition: "阴转晴", temp: "4°C / 9°C", note: "西风4级" },
    { city: "东京", condition: "晴", temp: "3°C / 11°C", note: "干燥晴朗" },
    { city: "纽约", condition: "多云", temp: "-1°C / 5°C", note: "西北风3级" },
    { city: "芝加哥", condition: "阵雪", temp: "-6°C / -1°C", note: "寒风明显" },
  ],
};

const sample = {
  date: "2026-12-30",
  modelId: "gemini-4-neon-test",
  slogan: "A concise record of a changing world",
  weather: validWeather,
  lede: "全球主要央行年末政策进入观察窗口，国际能源与贵金属价格窄幅波动，人工智能算力与模型治理继续成为欧美与亚洲监管焦点。",
  lead: {
    kicker: "MACRO & MONETARY POLICY",
    headline_en: "Major Central Banks Signal Cautious Path Entering 2027 Amid Sticky Services Inflation",
    standfirst: "欧美日央行在年末政策沟通中普遍强调数据依赖，市场重新校准明年上半年的降息节奏与长端美债定价。",
    paragraphs: [
      "多家主要央行在最新公布的会议纪要与公开讲话中释放谨慎信号，指出尽管商品通胀已明显回落，但服务业价格与薪资增速仍具韧性。",
      "机构分析普遍认为，利率高位维持时间拉长将进一步分化发达经济体与新兴市场的资本流向，明年一季度通胀与就业数据将成为关键分水岭。"
    ],
    key_figures: [
      { label: "美联储基准区间", value: "3.75%-4.00%", note: "市场押注一季度按兵不动概率上升" },
      { label: "欧元区核心通胀", value: "2.4%", note: "服务业分项回落速度慢于预期" },
      { label: "10 年期美债", value: "4.28%", note: "较上一交易日上行 3 个基点" }
    ],
    analysis: {
      media: "Financial Times",
      text: "评论认为，2027 年全球货币政策将从同步宽松转向节奏分化，财政赤字规模将成为长端债券收益率的重要锚点。",
      url: "https://www.ft.com/"
    },
    source: "Reuters / Financial Times",
    time_ago: "约 3 小时前",
    url: "https://www.reuters.com/",
    side_items: [
      {
        headline_en: "EU Finalizes Cross-Border Grid Investment Plan for 2027",
        summary_zh: "欧盟成员国就跨国电网互联融资机制达成一致，旨在缓解新能源并网瓶颈。该计划预计带动未来三年公私部门联合投资。",
        source: "The Guardian",
        time_ago: "约 4 小时前",
        url: "https://www.theguardian.com/"
      }
    ]
  },
  markets_strip: {
    as_of: "数据截至 2026年12月29日收盘（示例测试数据）",
    items: [
      { name: "标普 500", value: "6,042.15", change: "+0.32%（日）" },
      { name: "纳斯达克", value: "19,840.60", change: "+0.48%（日）" },
      { name: "10 年期美债收益率", value: "4.28%", change: "+3 bps" },
      { name: "布伦特原油", value: "$74.20", change: "-0.45%（日）" },
      { name: "黄金", value: "$2,685.40", change: "+0.22%（日）" },
      { name: "美元指数（DXY）", value: "106.42", change: "+0.18%（日）" },
      { name: "人民币兑美元（USD/CNY）", value: "7.2485", change: "-0.06%（日）" },
      { name: "日元兑美元（USD/JPY）", value: "154.60", change: "+0.25%（日）" }
    ]
  },
  sections: {
    geopolitics: [
      {
        headline_en: "UN Security Council Reviews Maritime Trade Corridor Safety",
        summary_zh: "联合国安理会就红海及关键国际航道安全举行闭门磋商，多国呼吁保障商船航行自由。航运保费与绕航成本仍是全球供应链核心变量。",
        source: "AP News",
        time_ago: "约 5 小时前",
        url: "https://apnews.com/"
      },
      {
        headline_en: "Banned Source Should Be Filtered Out",
        summary_zh: "这条测试数据来自被禁域名，渲染器应自动过滤。",
        source: "VOA",
        time_ago: "约 1 小时前",
        url: "https://www.voanews.com/test"
      }
    ],
    markets: [
      {
        headline_en: "China Manufacturing PMI Edges Higher on Year-End Export Orders",
        summary_zh: "最新采购经理指数显示制造业景气度温和改善，年末出口订单与高技术制造分项表现突出。机构关注明年一季度内需接续力度。",
        source: "财新 / 新华社",
        time_ago: "约 6 小时前",
        url: "https://www.caixin.com/"
      }
    ],
    tech: [
      {
        headline_en: "Open-Weight Reasoning Models Cut Inference Costs for Enterprise Workflows",
        summary_zh: "多家实验室发布新一代轻量化推理模型，在复杂代码与长文档分析中的单位调用成本显著下降。企业级私有部署门槛随之降低。",
        source: "Bloomberg",
        time_ago: "约 7 小时前",
        url: "https://www.bloomberg.com/"
      }
    ],
    society: [
      {
        headline_en: "WMO Reports Record High Ocean Heat Content in Annual Climate Brief",
        summary_zh: "世界气象组织年度简报显示，全球海洋热含量再创新高，极端降雨与沿海热浪频次上升。报告敦促各国加快城市防灾基础设施更新。",
        source: "BBC News",
        time_ago: "约 8 小时前",
        url: "https://www.bbc.com/"
      }
    ]
  }
};

// Test 1: Valid balanced brief with all 6 cities renders cleanly
const inputPath = path.join(tmpDir, "sample.json");
const outDocs = path.join(tmpDir, "docs");
fs.writeFileSync(inputPath, JSON.stringify(sample, null, 2), "utf8");

const result = spawnSync(
  process.execPath,
  [path.join(repoRoot, "scripts", "render-issue.mjs"), inputPath, "--docs-dir", outDocs],
  { encoding: "utf8" },
);

assert.equal(result.status, 0, `render-issue failed: ${result.stderr}`);

const html = fs.readFileSync(path.join(outDocs, "issues", "2026-12-30", "brief.html"), "utf8");
const rootIndex = fs.readFileSync(path.join(outDocs, "index.html"), "utf8");
const archive = fs.readFileSync(path.join(outDocs, "archive.html"), "utf8");
const md = fs.readFileSync(path.join(outDocs, "issues", "2026-12-30", "brief.md"), "utf8");

assert.ok(html.includes("--paper: #f7f3e9"), "Missing paper brand color");
assert.ok(html.includes("--red: #8a2b2b"), "Missing red brand color");
assert.ok(html.includes('data-model-id="gemini-4-neon-test"'), "Missing exact model id attribution");
assert.ok(!html.includes("voanews.com"), "Banned domain leaked into HTML");
assert.ok(!html.includes("Banned Source Should Be Filtered Out"), "Banned source item was not filtered");
assert.ok(html.includes("标普 500") && html.includes("日元兑美元（USD/JPY）"), "Missing market strip items");
for (const city of ["上海", "巴黎", "伦敦", "东京", "纽约", "芝加哥"]) {
  assert.ok(html.includes(city), `HTML missing weather city: ${city}`);
  assert.ok(md.includes(city), `Markdown missing weather city: ${city}`);
}
assert.ok(rootIndex.includes("六城天气"), "Root index missing weather strip");
assert.ok(rootIndex.includes("./issues/2026-12-30/brief.mp3"), "Root index missing MP3 audio path");
assert.ok(html.includes("./brief.mp3"), "Issue page missing relative MP3 audio path");
assert.ok(html.includes("speechSynthesis"), "Issue page missing browser TTS fallback");
assert.ok(archive.includes("2026-12-30"), "Archive did not list issue");

// Test 2: Single source > 40% must be rejected (exit code 2)
const skewedSample = structuredClone(sample);
skewedSample.sections.geopolitics[0].source = "The Guardian";
skewedSample.sections.geopolitics[0].url = "https://www.theguardian.com/world";
skewedSample.sections.markets[0].source = "Guardian";
skewedSample.sections.markets[0].url = "https://www.theguardian.com/business";
skewedSample.sections.tech[0].source = "卫报";
skewedSample.sections.tech[0].url = "https://www.theguardian.com/tech";

const skewedPath = path.join(tmpDir, "skewed.json");
fs.writeFileSync(skewedPath, JSON.stringify(skewedSample, null, 2), "utf8");
const skewedRes = spawnSync(
  process.execPath,
  [path.join(repoRoot, "scripts", "render-issue.mjs"), skewedPath, "--docs-dir", outDocs],
  { encoding: "utf8" },
);
assert.equal(skewedRes.status, 2, `Expected exit code 2 for >40% source skew, got ${skewedRes.status}`);
assert.ok(skewedRes.stderr.includes("The Guardian"), "Skew error should report The Guardian");

// Test 3: Missing weather city must be rejected (exit code 3)
const missingWeatherSample = structuredClone(sample);
missingWeatherSample.weather.cities = validWeather.cities.slice(0, 4);
const missingWeatherPath = path.join(tmpDir, "missing-weather.json");
fs.writeFileSync(missingWeatherPath, JSON.stringify(missingWeatherSample, null, 2), "utf8");
const weatherRes = spawnSync(
  process.execPath,
  [path.join(repoRoot, "scripts", "render-issue.mjs"), missingWeatherPath, "--docs-dir", outDocs],
  { encoding: "utf8" },
);
assert.equal(weatherRes.status, 3, `Expected exit code 3 for missing weather cities, got ${weatherRes.status}`);
assert.ok(weatherRes.stderr.includes("纽约") && weatherRes.stderr.includes("芝加哥"), "Error should list missing cities");

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log("ALL RENDER, WEATHER & 40% SOURCE-CAP TESTS PASSED!");
