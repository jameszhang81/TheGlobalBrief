import fs from "node:fs";
import path from "node:path";

export const BANNED_DOMAINS = [
  "voanews.com",
  "voachinese.com",
  "rfa.org",
  "epochtimes.com",
  "theepochtimes.com",
  "ntdtv.com",
  "soundofhope.org",
  "secretchina.com",
  "aboluowang.com",
];

export const BANNED_SOURCE_KEYWORDS = [
  "美国之音",
  "voa",
  "自由亚洲电台",
  "rfa",
  "大纪元",
  "epoch times",
  "新唐人",
  "ntdtv",
  "希望之声",
  "sound of hope",
];

export const MARKET_KEYS = [
  "标普 500",
  "纳斯达克",
  "10 年期美债收益率",
  "布伦特原油",
  "黄金",
  "美元指数（DXY）",
  "人民币兑美元（USD/CNY）",
  "日元兑美元（USD/JPY）",
];

export const WEATHER_CITIES = [
  { key: "上海", label: "上海", en: "SHANGHAI" },
  { key: "巴黎", label: "巴黎", en: "PARIS" },
  { key: "伦敦", label: "伦敦", en: "LONDON" },
  { key: "东京", label: "东京", en: "TOKYO" },
  { key: "纽约", label: "纽约", en: "NEW YORK" },
  { key: "芝加哥", label: "芝加哥", en: "CHICAGO" },
];

export const MAX_SINGLE_SOURCE_RATIO = 0.4;

const SOURCE_CANONICAL_PATTERNS = [
  { canonical: "The Guardian", match: /(?:theguardian\.com|\bthe\s+guardian\b|\bguardian\b|卫报)/i },
  { canonical: "Reuters", match: /(?:reuters\.com|\breuters\b|路透)/i },
  { canonical: "AP", match: /(?:apnews\.com|\bassociated\s+press\b|\bap\s+news\b|\bap\b|美联社)/i },
  { canonical: "AFP", match: /(?:afp\.com|\bafp\b|法新社)/i },
  { canonical: "Bloomberg", match: /(?:bloomberg\.com|\bbloomberg\b|彭博)/i },
  { canonical: "Financial Times", match: /(?:ft\.com|\bfinancial\s+times\b|\bft\b|金融时报)/i },
  { canonical: "The Wall Street Journal", match: /(?:wsj\.com|\bwall\s+street\s+journal\b|\bwsj\b|华尔街日报)/i },
  { canonical: "BBC", match: /(?:bbc\.co\.uk|bbc\.com|\bbbc\b)/i },
  { canonical: "CNBC", match: /(?:cnbc\.com|\bcnbc\b)/i },
  { canonical: "Al Jazeera", match: /(?:aljazeera\.com|\bal\s+jazeera\b|半岛电视台)/i },
  { canonical: "Nikkei", match: /(?:nikkei\.com|\bnikkei\b|日经)/i },
  { canonical: "The Economist", match: /(?:economist\.com|\beconomist\b|经济学人)/i },
  { canonical: "新华社", match: /(?:xinhuanet\.com|news\.cn|xinhua|新华社)/i },
  { canonical: "人民网", match: /(?:people\.com\.cn|人民网|人民日报)/i },
  { canonical: "央视", match: /(?:cctv\.com|cgtn\.com|央视|总台)/i },
  { canonical: "中新社", match: /(?:chinanews\.com|中新社|中新网)/i },
  { canonical: "财新", match: /(?:caixin\.com|财新)/i },
  { canonical: "第一财经", match: /(?:yicai\.com|第一财经)/i },
  { canonical: "澎湃新闻", match: /(?:thepaper\.cn|澎湃)/i },
  { canonical: "界面新闻", match: /(?:jiemian\.com|界面)/i },
];

export function canonicalizeOutlet(rawName, rawUrl = "") {
  const combined = `${rawName || ""} ${rawUrl || ""}`;
  for (const rule of SOURCE_CANONICAL_PATTERNS) {
    if (rule.match.test(combined)) return rule.canonical;
  }
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (host) return host;
    } catch {
      // ignore invalid url
    }
  }
  return String(rawName || "未知来源").trim() || "未知来源";
}

export function analyzeSourceDiversity(data, maxRatio = MAX_SINGLE_SOURCE_RATIO) {
  const stories = [
    data?.lead,
    ...(data?.lead?.side_items || []),
    ...(data?.sections?.geopolitics || []),
    ...(data?.sections?.markets || []),
    ...(data?.sections?.tech || []),
    ...(data?.sections?.society || []),
  ].filter(Boolean);

  const total = stories.length;
  const counts = new Map();

  for (const item of stories) {
    const tokens = String(item.source || "")
      .split(/[\/、,|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const outletsForStory = new Set();
    if (tokens.length > 0) {
      for (const token of tokens) {
        outletsForStory.add(canonicalizeOutlet(token, tokens.length === 1 ? item.url : ""));
      }
    } else {
      outletsForStory.add(canonicalizeOutlet("", item.url));
    }
    for (const outlet of outletsForStory) {
      counts.set(outlet, (counts.get(outlet) || 0) + 1);
    }
  }

  const breakdown = [...counts.entries()]
    .map(([source, count]) => ({
      source,
      count,
      ratio: total > 0 ? count / total : 0,
    }))
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));

  const violations =
    total >= 5
      ? breakdown.filter((entry) => entry.ratio > maxRatio + 1e-9)
      : [];

  return { total, maxRatio, breakdown, violations };
}

export function validateWeatherCoverage(data) {
  const cities = Array.isArray(data?.weather?.cities) ? data.weather.cities : [];
  const missing = [];
  for (const reqCity of WEATHER_CITIES) {
    const found = cities.find((c) => {
      const name = String(c?.city || "").trim();
      return name.includes(reqCity.key) || name.toUpperCase().includes(reqCity.en);
    });
    const condition = String(found?.condition || "").trim();
    const temp = String(found?.temp || "").trim();
    if (!found || (!condition && !temp) || condition === "暂缺" || temp === "暂缺") {
      missing.push(reqCity.label);
    }
  }
  return { ok: missing.length === 0, missing };
}

const WEEKDAYS_ZH = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const WEEKDAYS_EN = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const MONTHS_EN = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];

export function isBannedUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return BANNED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function isBannedSourceName(source) {
  if (!source || typeof source !== "string") return false;
  const lower = source.toLowerCase();
  return BANNED_SOURCE_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getBeijingDateInfo(overrideYmd = "") {
  let year;
  let month;
  let day;

  if (overrideYmd && /^\d{4}-\d{2}-\d{2}$/.test(overrideYmd.trim())) {
    const parts = overrideYmd.trim().split("-").map(Number);
    [year, month, day] = parts;
  } else {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    year = Number(parts.find((p) => p.type === "year").value);
    month = Number(parts.find((p) => p.type === "month").value);
    day = Number(parts.find((p) => p.type === "day").value);
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const weekdayIdx = utcDate.getUTCDay();
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");

  return {
    ymd: `${year}-${mm}-${dd}`,
    zhDate: `${year}年${month}月${day}日`,
    zhDateline: `${year}年${month}月${day}日 · ${WEEKDAYS_ZH[weekdayIdx]} · 北京`,
    enDateUpper: `${WEEKDAYS_EN[weekdayIdx]}, ${MONTHS_EN[month - 1]} ${day}, ${year}`,
  };
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  try {
    const parsed = new URL(rawUrl.trim());
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    if (isBannedUrl(parsed.href)) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function cleanStory(item) {
  if (!item || typeof item !== "object") return null;
  if (item.url && isBannedUrl(item.url)) return null;
  if (isBannedSourceName(item.source)) return null;
  const headlineEn = String(item.headline_en || item.title_en || "").trim();
  const summaryZh = String(item.summary_zh || item.summary || "").trim();
  if (!headlineEn && !summaryZh) return null;
  return {
    headline_en: headlineEn || "Global Dispatch",
    summary_zh: summaryZh,
    source: String(item.source || "主流媒体").trim(),
    time_ago: String(item.time_ago || "24 小时内").trim(),
    url: sanitizeUrl(item.url),
  };
}

export function normalizeBriefData(raw, { dateInfo, modelId = "", customFocus = "" }) {
  const safeArray = (val) => (Array.isArray(val) ? val : []);
  const resolvedModelId = String(modelId || raw?.modelId || raw?.model_id || "antigravity-cloud-agent").trim();

  const rawMarkets = safeArray(raw?.markets_strip?.items);
  const marketItems = MARKET_KEYS.map((label, idx) => {
    const found =
      rawMarkets.find((m) => String(m?.name || "").includes(label.slice(0, 2))) ||
      rawMarkets[idx] ||
      {};
    return {
      name: label,
      value: String(found.value || "暂缺").trim(),
      change: String(found.change || "—").trim(),
      note: String(found.note || "").trim(),
    };
  });

  const lead = raw?.lead || {};
  const leadParagraphs = safeArray(lead.paragraphs)
    .map((p) => String(p || "").trim())
    .filter(Boolean);
  if (leadParagraphs.length === 0 && lead.summary_zh) {
    leadParagraphs.push(String(lead.summary_zh).trim());
  }

  const keyFigures = safeArray(lead.key_figures)
    .slice(0, 3)
    .map((k) => ({
      label: String(k?.label || "").trim(),
      value: String(k?.value || "").trim(),
      note: String(k?.note || "").trim(),
    }))
    .filter((k) => k.label || k.value);

  const analysis =
    lead.analysis && lead.analysis.text && !isBannedSourceName(lead.analysis.media) && !isBannedUrl(lead.analysis.url)
      ? {
          media: String(lead.analysis.media || "权威媒体分析").trim(),
          text: String(lead.analysis.text || "").trim(),
          url: sanitizeUrl(lead.analysis.url),
        }
      : null;

  const sideItems = safeArray(lead.side_items).map(cleanStory).filter(Boolean);
  const geopolitics = safeArray(raw?.sections?.geopolitics).map(cleanStory).filter(Boolean);
  const markets = safeArray(raw?.sections?.markets).map(cleanStory).filter(Boolean);
  const tech = safeArray(raw?.sections?.tech).map(cleanStory).filter(Boolean);
  const society = safeArray(raw?.sections?.society).map(cleanStory).filter(Boolean);

  const rawWeatherCities = safeArray(raw?.weather?.cities);
  const hasWeatherInput = rawWeatherCities.length > 0;
  const weather = hasWeatherInput
    ? {
        date_label: String(raw?.weather?.date_label || `${dateInfo.zhDate} 当日预报`).trim(),
        cities: WEATHER_CITIES.map((spec) => {
          const found =
            rawWeatherCities.find((c) => {
              const name = String(c?.city || c?.name || "").trim();
              return name.includes(spec.key) || name.toUpperCase().includes(spec.en);
            }) || {};
          return {
            city: spec.label,
            en: spec.en,
            condition: String(found.condition || "暂缺").trim(),
            temp: String(found.temp || "暂缺").trim(),
            note: String(found.note || "").trim(),
          };
        }),
      }
    : null;

  return {
    date: dateInfo.ymd,
    zhDate: dateInfo.zhDate,
    zhDateline: dateInfo.zhDateline,
    enDateUpper: dateInfo.enDateUpper,
    modelId: resolvedModelId,
    customFocus: String(customFocus || raw?.customFocus || raw?.custom_focus || "").trim(),
    slogan: String(raw?.slogan || "A concise record of a changing world").trim(),
    weather,
    lede: String(raw?.lede || "今日全球要闻汇总如下。").trim(),
    lead: {
      kicker: String(lead.kicker || "FRONT PAGE LEAD").trim(),
      headline_en: String(lead.headline_en || "Top Global Story").trim(),
      standfirst: String(lead.standfirst || "").trim(),
      paragraphs: leadParagraphs,
      key_figures: keyFigures,
      analysis,
      source: String(lead.source || "主流媒体综合").trim(),
      time_ago: String(lead.time_ago || "24 小时内").trim(),
      url: sanitizeUrl(lead.url),
      side_items: sideItems,
    },
    markets_strip: {
      as_of: String(raw?.markets_strip?.as_of || `数据截至 ${dateInfo.zhDate} 最近收盘`).trim(),
      items: marketItems,
    },
    sections: {
      geopolitics,
      markets,
      tech,
      society,
    },
    data_window: String(raw?.data_window || `统计窗口：截至 ${dateInfo.zhDate}（北京时间）过去 24–48 小时公开报道`).trim(),
    disclaimer: String(
      raw?.disclaimer ||
        "本简报基于公开权威媒体与官方机构报道整理，仅供信息参考，不构成投资或政策建议。",
    ).trim(),
    generated_at: raw?.generated_at || new Date().toISOString(),
  };
}

function renderMeta(item) {
  const parts = [escapeHtml(item.source), escapeHtml(item.time_ago)].filter(Boolean);
  const link = item.url
    ? ` · <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">阅读原文 ↗</a>`
    : "";
  return `<div class="meta">${parts.join(" · ")}${link}</div>`;
}

function renderStoryCard(item, numStr) {
  return `
      <article class="story">
        <span class="story-no">${escapeHtml(numStr)}</span>
        <h3>${escapeHtml(item.headline_en)}</h3>
        <p>${escapeHtml(item.summary_zh)}</p>
        ${renderMeta(item)}
      </article>`;
}

// Brand Baseline CSS — 基线，勿改配色与字体栈
const NEWSPAPER_BASE_CSS = `
    :root {
      --font-sans: "Helvetica Neue", "PingFang SC", "Microsoft YaHei", "Noto Sans SC",
        "Source Han Sans", "HarmonyOS Sans", sans-serif;
      --font-serif: "Georgia", "Times New Roman", "Songti SC", "STSong", "SimSun", serif;
      --paper: #f7f3e9;
      --red: #8a2b2b;
      --wash: #efe9db;
      --ink: #1a1a1a;
      --ink-soft: #3a332b;
      --muted: #6b6560;
      --rule: #d6c9b2;
      --gutter: #2b2b2b;
    }
    * { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; }
    body {
      margin: 0;
      background: #e7e1d3;
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 14.5px;
      line-height: 1.8;
    }
    a { color: inherit; text-decoration: none; }
    a:hover { color: var(--red); }

    /* Top Site Utility Bar */
    .site-bar {
      width: min(1360px, calc(100% - 32px));
      margin: 14px auto 0;
      padding: 6px 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 16px;
      color: var(--muted);
      font-size: 11.5px;
      letter-spacing: 0.6px;
    }
    .site-bar .sb-links {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .site-bar a {
      color: var(--ink-soft);
      border-bottom: 1px solid transparent;
    }
    .site-bar a:hover {
      color: var(--red);
      border-bottom-color: var(--red);
    }
    .site-bar .sb-badge {
      padding: 1px 8px;
      margin-right: 10px;
      background: var(--wash);
      border: 1px solid var(--rule);
      color: var(--red);
      font-weight: 700;
      font-size: 11px;
    }

    .sheet {
      width: min(1360px, calc(100% - 32px));
      margin: 8px auto 38px;
      padding: 26px 38px 32px;
      background: var(--paper);
      border-top: 2px solid var(--ink);
      border-bottom: 4px double var(--ink);
    }

    /* Five-row Masthead */
    .masthead {
      padding: 10px 0 13px;
      border-top: 2px solid var(--ink);
      border-bottom: 4px double var(--ink);
      text-align: center;
    }
    .kicker {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 0 0 7px;
      border-bottom: 1px solid var(--ink);
      color: var(--muted);
      font-family: var(--font-sans);
      font-size: 10.5px;
      letter-spacing: 2.5px;
      text-transform: uppercase;
      text-align: left;
    }
    .masthead h1 {
      margin: 14px 0 0;
      font-family: var(--font-serif);
      font-size: 48px;
      line-height: 1.02;
      letter-spacing: 7px;
      white-space: nowrap;
      font-weight: 700;
    }
    .sub-cn {
      margin: 14px 0 12px;
      padding-top: 10px;
      border-top: 1px solid var(--rule);
      color: var(--red);
      font-family: var(--font-sans);
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 13px;
      text-indent: 13px;
    }
    .dateline {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 16px;
      padding: 8px 0;
      border-top: 1px solid var(--ink);
      color: var(--muted);
      font-size: 11.5px;
      letter-spacing: .5px;
      text-align: left;
    }
    .dateline .motto {
      font-family: var(--font-serif);
      font-style: italic;
      text-align: center;
      color: var(--ink-soft);
    }
    .dateline .edition {
      text-align: right;
      letter-spacing: 1.8px;
      text-transform: uppercase;
    }
    .credits {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding-top: 7px;
      border-top: 1px solid var(--rule);
      color: var(--muted);
      font-size: 11.5px;
      letter-spacing: 1.2px;
      text-align: left;
    }
    .credits .role { color: var(--red); font-weight: 700; }

    /* Section index bar */
    .index {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      margin-top: 12px;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--gutter);
    }
    .index a {
      padding: 8px 8px;
      border-right: 1px solid var(--rule);
      color: var(--muted);
      font-size: 11px;
      letter-spacing: 1px;
      text-align: center;
    }
    .index a:last-child { border-right: 0; }

    /* Lede / 今日要点 */
    .lede {
      display: grid;
      grid-template-columns: 112px 1fr;
      gap: 20px;
      align-items: start;
      margin-top: 18px;
      padding: 18px 22px;
      background: var(--wash);
      border-left: 4px solid var(--red);
    }

    /* Audio Edition Bar */
    .audio-bar {
      margin-top: 14px;
      padding: 10px 16px 12px;
      background: var(--wash);
      border-top: 1px solid var(--ink);
      border-bottom: 1px solid var(--ink);
    }
    .audio-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 14px;
      margin-bottom: 8px;
    }
    .audio-title-wrap {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 8px 12px;
    }
    .audio-title {
      color: var(--red);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 2px;
    }
    .audio-status {
      color: var(--muted);
      font-size: 11.5px;
    }
    .audio-tools {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .audio-btn {
      padding: 3px 9px;
      border: 1px solid var(--rule);
      background: var(--paper);
      color: var(--ink-soft);
      font-family: var(--font-sans);
      font-size: 11.5px;
      cursor: pointer;
      line-height: 1.5;
    }
    .audio-btn:hover {
      border-color: var(--red);
      color: var(--red);
    }
    .audio-btn.active {
      background: var(--red);
      border-color: var(--red);
      color: var(--paper);
      font-weight: 700;
    }
    .audio-btn.primary {
      background: var(--red);
      border-color: var(--red);
      color: var(--paper);
      font-weight: 700;
    }
    .audio-btn.primary:hover {
      opacity: 0.9;
      color: var(--paper);
    }
    .audio-native {
      width: 100%;
      height: 38px;
      display: block;
    }
    .tts-controls {
      display: none;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .tts-controls.show {
      display: flex;
    }
    .tts-now {
      color: var(--muted);
      font-size: 12px;
      margin-left: 4px;
    }
    .reading-now {
      background: rgba(138, 43, 43, 0.06);
      outline: 1px solid var(--red);
      outline-offset: 4px;
    }

    /* Six-City Weather Strip */
    .weather-strip {
      margin-top: 14px;
      border-top: 1px solid var(--ink);
      border-bottom: 1px solid var(--ink);
      background: var(--wash);
    }
    .weather-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 6px 12px;
      padding: 7px 14px;
      border-bottom: 1px solid var(--rule);
    }
    .weather-head .wh-title {
      color: var(--red);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 2px;
    }
    .weather-head .wh-date {
      color: var(--muted);
      font-size: 11px;
    }
    .weather-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
    .weather-cell {
      min-width: 0;
      padding: 9px 12px 10px;
      border-right: 1px solid var(--rule);
    }
    .weather-cell:last-child { border-right: 0; }
    .weather-cell .wc-city {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      color: var(--ink);
    }
    .weather-cell .wc-en {
      color: var(--muted);
      font-size: 9.5px;
      font-weight: 400;
      letter-spacing: 0.8px;
    }
    .weather-cell .wc-temp {
      display: block;
      margin-top: 3px;
      font-family: var(--font-serif);
      font-size: 15.5px;
      font-weight: 700;
      color: var(--red);
      line-height: 1.2;
    }
    .weather-cell .wc-cond {
      display: block;
      margin-top: 2px;
      font-size: 11.5px;
      color: var(--ink-soft);
      line-height: 1.45;
    }
    .lede .tag {
      display: inline-block;
      padding: 6px 10px 5px;
      background: var(--red);
      color: var(--paper);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 2px;
      text-align: center;
    }
    .lede p {
      margin: 0;
      color: var(--ink-soft);
      font-size: 14.5px;
      line-height: 1.8;
    }

    /* Section header */
    .section { margin-top: 28px; }
    .section-head {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: end;
      gap: 16px;
      padding-bottom: 8px;
      border-bottom: 4px double var(--ink);
    }
    .section-title {
      margin: 0;
      font-family: var(--font-sans);
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: var(--red);
    }
    .section-title .num { margin-right: 8px; color: var(--red); }
    .section-deck {
      max-width: 620px;
      color: var(--muted);
      font-size: 11.5px;
      line-height: 1.5;
      text-align: right;
    }

    /* 01 Lead Grid */
    .lead-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.72fr) minmax(300px, .88fr);
      margin-top: 18px;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--gutter);
    }
    .lead-grid.solo { grid-template-columns: 1fr; }
    .lead-main {
      min-width: 0;
      padding: 18px 28px 20px 0;
      border-right: 1px solid var(--gutter);
    }
    .lead-grid.solo .lead-main { padding-right: 0; border-right: 0; }
    .kicker-tag {
      color: var(--red);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 2px;
      text-transform: uppercase;
    }
    .lead-main h2 {
      margin: 8px 0 10px;
      font-family: var(--font-serif);
      font-size: 32px;
      line-height: 1.15;
      color: var(--ink);
    }
    .standfirst {
      margin: 0 0 14px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--rule);
      color: var(--ink-soft);
      font-size: 15.5px;
      line-height: 1.7;
      font-weight: 500;
    }
    .lead-main p {
      margin: 0 0 12px;
      color: var(--ink-soft);
      font-size: 14.5px;
      line-height: 1.8;
    }
    .figure-matrix {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      margin: 15px 0;
      border-top: 2px solid var(--red);
      border-bottom: 1px solid var(--rule);
      background: var(--wash);
    }
    .figure-cell {
      min-width: 0;
      padding: 12px 14px;
      border-right: 1px solid var(--rule);
    }
    .figure-cell:last-child { border-right: 0; }
    .figure-cell .fg-name {
      color: var(--red);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1px;
    }
    .figure-cell .fg-val {
      display: block;
      margin: 4px 0 3px;
      font-family: var(--font-serif);
      font-size: 20px;
      line-height: 1.15;
      color: var(--ink);
      font-weight: 700;
    }
    .figure-cell .fg-note {
      font-size: 12px;
      line-height: 1.55;
      color: var(--ink-soft);
    }

    .analysis-box {
      margin: 14px 0 12px;
      padding: 12px 16px;
      background: var(--wash);
      border-left: 3px solid var(--red);
      font-size: 13.5px;
      line-height: 1.75;
      color: var(--ink-soft);
    }
    .analysis-box .ab-label {
      color: var(--red);
      font-weight: 700;
      font-size: 12px;
      letter-spacing: .8px;
      display: block;
      margin-bottom: 4px;
    }

    .lead-side {
      min-width: 0;
      padding: 18px 0 20px 24px;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
    }
    .side-item {
      padding-bottom: 18px;
      border-bottom: 1px solid var(--rule);
    }
    .side-item:last-child { padding-bottom: 0; border-bottom: 0; }
    .side-item + .side-item { margin-top: 18px; }
    .side-item h3 {
      margin: 6px 0 9px;
      font-family: var(--font-serif);
      font-size: 19px;
      line-height: 1.26;
      color: var(--ink);
    }
    .side-item p {
      margin: 0;
      color: var(--ink-soft);
      font-size: 14px;
      line-height: 1.78;
    }

    .meta {
      margin-top: 9px;
      color: var(--muted);
      font-size: 11px;
      line-height: 1.6;
    }
    .meta a {
      color: var(--red);
      border-bottom: 1px solid var(--rule);
    }
    .meta a:hover { border-bottom-color: var(--red); }

    /* Shared story styles */
    .story-no {
      display: inline-block;
      margin-bottom: 5px;
      color: var(--red);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 1.4px;
    }
    .story h3 {
      margin: 0 0 8px;
      font-family: var(--font-serif);
      font-size: 16.5px;
      line-height: 1.32;
      color: var(--ink);
    }
    .story p {
      margin: 0;
      color: var(--ink-soft);
      font-size: 14.5px;
      line-height: 1.78;
    }

    /* Multi-column story grids */
    .story-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      border-bottom: 1px solid var(--gutter);
    }
    .story-grid-3 .story {
      min-width: 0;
      padding: 18px 20px;
      border-right: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }
    .story-grid-3 .story:nth-child(3n) { border-right: 0; padding-right: 0; }
    .story-grid-3 .story:nth-child(3n+1) { padding-left: 0; }

    .story-grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      border-bottom: 1px solid var(--gutter);
    }
    .story-grid-2 .story {
      min-width: 0;
      padding: 18px 22px;
      border-right: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }
    .story-grid-2 .story:nth-child(2n) { border-right: 0; padding-right: 0; }
    .story-grid-2 .story:nth-child(2n+1) { padding-left: 0; }

    /* Markets Data Strip (4x2 editorial ledger) */
    .market-strip {
      margin-top: 16px;
      border-top: 2px solid var(--ink);
      border-bottom: 2px solid var(--ink);
      background: var(--wash);
    }
    .strip-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 8px 12px;
      padding: 9px 16px;
      border-bottom: 1px solid var(--rule);
    }
    .strip-head .sh-title {
      color: var(--red);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 2px;
    }
    .strip-head .sh-date {
      color: var(--muted);
      font-size: 11px;
    }
    .strip-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .strip-cell {
      min-width: 0;
      padding: 11px 16px 12px;
      border-right: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }
    .strip-cell:nth-child(4n) { border-right: 0; }
    .strip-cell:nth-child(n+5) { border-bottom: 0; }
    .strip-cell .mk-name {
      display: block;
      color: var(--muted);
      font-size: 11px;
      font-weight: 700;
      letter-spacing: .6px;
    }
    .strip-cell .mk-val {
      display: block;
      margin-top: 3px;
      font-family: var(--font-serif);
      font-size: 19px;
      line-height: 1.15;
      color: var(--ink);
      font-weight: 700;
    }
    .strip-cell .mk-chg {
      display: block;
      margin-top: 3px;
      color: var(--ink-soft);
      font-size: 11.5px;
      line-height: 1.45;
    }

    /* Footer */
    .footer {
      margin-top: 24px;
      padding-top: 14px;
      border-top: 2px solid var(--ink);
      display: flex;
      justify-content: space-between;
      gap: 20px;
      color: var(--muted);
      font-size: 11.5px;
      line-height: 1.65;
    }
    .footer .ft-left { max-width: 780px; }
    .footer .ft-right { text-align: right; white-space: nowrap; }

    /* Archive List */
    .archive-list {
      margin-top: 18px;
      border-top: 1px solid var(--ink);
    }
    .archive-row {
      display: grid;
      grid-template-columns: 120px 1fr auto;
      gap: 16px;
      align-items: baseline;
      padding: 14px 4px;
      border-bottom: 1px solid var(--rule);
    }
    .archive-date {
      font-family: var(--font-serif);
      font-weight: 700;
      color: var(--red);
      font-size: 14px;
    }
    .archive-title {
      font-family: var(--font-serif);
      font-size: 17px;
      color: var(--ink);
      font-weight: 700;
    }
    .archive-sub {
      display: block;
      margin-top: 3px;
      font-family: var(--font-sans);
      font-size: 13px;
      color: var(--ink-soft);
      font-weight: 400;
    }
    .archive-actions {
      font-size: 12px;
      color: var(--muted);
      white-space: nowrap;
    }
    .archive-actions a {
      color: var(--red);
      border-bottom: 1px solid var(--rule);
      margin-left: 10px;
    }

    @media (max-width: 1024px) {
      .sheet { padding: 20px 24px 26px; }
      .masthead h1 { font-size: 38px; letter-spacing: 5px; }
      .lead-grid { grid-template-columns: 1fr; }
      .lead-main { padding: 18px 0; border-right: 0; border-bottom: 1px solid var(--gutter); }
      .lead-side { padding: 18px 0 0; }
      .story-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .story-grid-3 .story { padding: 16px 14px; }
      .story-grid-3 .story:nth-child(3n) { border-right: 1px solid var(--rule); padding-right: 14px; }
      .story-grid-3 .story:nth-child(2n) { border-right: 0; padding-right: 0; }
      .story-grid-3 .story:nth-child(2n+1) { padding-left: 0; }
      .strip-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .strip-cell:nth-child(2n) { border-right: 0; }
      .strip-cell:nth-child(n+5) { border-bottom: 1px solid var(--rule); }
      .strip-cell:nth-child(n+7) { border-bottom: 0; }
      .weather-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .weather-cell { border-bottom: 1px solid var(--rule); }
      .weather-cell:nth-child(3n) { border-right: 0; }
      .weather-cell:nth-child(n+4) { border-bottom: 0; }
    }

    @media (max-width: 640px) {
      .site-bar, .sheet { width: calc(100% - 16px); }
      .sheet { margin: 8px auto 22px; padding: 16px 16px 22px; }
      .weather-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .weather-cell { border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
      .weather-cell:nth-child(2n) { border-right: 0; }
      .weather-cell:nth-child(3n) { border-right: 1px solid var(--rule); }
      .weather-cell:nth-child(6n) { border-right: 0; }
      .weather-cell:nth-child(n+4) { border-bottom: 1px solid var(--rule); }
      .weather-cell:nth-child(n+5) { border-bottom: 0; }
      .kicker { font-size: 9.5px; letter-spacing: 1.5px; }
      .masthead h1 { font-size: 27px; letter-spacing: 2.5px; white-space: normal; }
      .sub-cn { font-size: 13px; letter-spacing: 9px; text-indent: 9px; margin: 10px 0; }
      .dateline { grid-template-columns: 1fr auto; font-size: 11px; }
      .dateline .motto { display: none; }
      .credits { flex-direction: column; align-items: flex-start; gap: 4px; font-size: 11px; }
      .index { display: flex; flex-wrap: wrap; }
      .index a { flex: 1 1 33%; border-bottom: 1px solid var(--rule); }
      .lede { grid-template-columns: 1fr; gap: 10px; padding: 14px 16px; }
      .section-head { grid-template-columns: 1fr; gap: 6px; }
      .section-deck { text-align: left; }
      .lead-main h2 { font-size: 24px; }
      .figure-matrix { grid-template-columns: 1fr; }
      .figure-cell { border-right: 0; border-bottom: 1px solid var(--rule); }
      .figure-cell:last-child { border-bottom: 0; }
      .story-grid-3, .story-grid-2 { grid-template-columns: 1fr; }
      .story-grid-3 .story, .story-grid-2 .story { padding: 15px 0; border-right: 0; }
      .footer { flex-direction: column; gap: 8px; }
      .footer .ft-right { text-align: left; white-space: normal; }
      .archive-row { grid-template-columns: 1fr; gap: 6px; }
      .archive-actions a { margin-left: 0; margin-right: 12px; }
    }
`;

export function renderBriefHtml(data, { isRootIndex = false } = {}) {
  const archiveHref = isRootIndex ? "./archive.html" : "../../archive.html";
  const latestHref = isRootIndex ? "./index.html" : "../../index.html";
  const mdHref = isRootIndex ? `./issues/${data.date}/brief.md` : "./brief.md";
  const permalinkHref = isRootIndex ? `./issues/${data.date}/brief.html` : "./brief.html";
  const audioHref = isRootIndex ? `./issues/${data.date}/brief.mp3` : "./brief.mp3";

  let counter = 1;
  const nextNo = () => String(counter++).padStart(2, "0");

  const leadNo = nextNo();
  const figuresHtml = data.lead.key_figures.length
    ? `<div class="figure-matrix">${data.lead.key_figures
        .map(
          (f) => `<div class="figure-cell">
            <span class="fg-name">${escapeHtml(f.label)}</span>
            <span class="fg-val">${escapeHtml(f.value)}</span>
            <span class="fg-note">${escapeHtml(f.note)}</span>
          </div>`,
        )
        .join("")}</div>`
    : "";

  const analysisHtml = data.lead.analysis
    ? `<div class="analysis-box">
        <span class="ab-label">评论/分析摘录（${escapeHtml(data.lead.analysis.media)}）</span>
        ${escapeHtml(data.lead.analysis.text)}
        ${
          data.lead.analysis.url
            ? `<div class="meta"><a href="${escapeHtml(data.lead.analysis.url)}" target="_blank" rel="noopener noreferrer">查看分析来源 ↗</a></div>`
            : ""
        }
      </div>`
    : "";

  const sideHtml = data.lead.side_items.length
    ? `<aside class="lead-side">${data.lead.side_items
        .map((item) => {
          const no = nextNo();
          return `<article class="side-item">
            <span class="story-no">NO.${no}</span>
            <h3>${escapeHtml(item.headline_en)}</h3>
            <p>${escapeHtml(item.summary_zh)}</p>
            ${renderMeta(item)}
          </article>`;
        })
        .join("")}</aside>`
    : "";

  const renderSection = (id, num, title, deck, items, gridClass, extraTopHtml = "") => {
    if (!items.length && !extraTopHtml) return "";
    const cards = items.map((item) => renderStoryCard(item, `NO.${nextNo()}`)).join("");
    return `
    <section class="section" id="${id}">
      <div class="section-head">
        <h2 class="section-title"><span class="num">${num}</span><span class="cn">${title}</span></h2>
        <div class="section-deck">${escapeHtml(deck)}</div>
      </div>
      ${extraTopHtml}
      ${cards ? `<div class="${gridClass}">${cards}</div>` : ""}
    </section>`;
  };

  const marketStripHtml = `
      <div class="market-strip" aria-label="行情速览">
        <div class="strip-head">
          <span class="sh-title">行情速览 · MARKETS DATA STRIP</span>
          <span class="sh-date">${escapeHtml(data.markets_strip.as_of)}</span>
        </div>
        <div class="strip-grid">
          ${data.markets_strip.items
            .map(
              (m) => `<div class="strip-cell">
                <span class="mk-name">${escapeHtml(m.name)}</span>
                <span class="mk-val">${escapeHtml(m.value)}</span>
                <span class="mk-chg">${escapeHtml(m.change)}${m.note ? ` · ${escapeHtml(m.note)}` : ""}</span>
              </div>`,
            )
            .join("")}
        </div>
      </div>`;

  const focusBadge = data.customFocus
    ? `<span class="sb-badge">特刊重心：${escapeHtml(data.customFocus)}</span>`
    : "";

  const weatherStripHtml =
    data.weather && Array.isArray(data.weather.cities) && data.weather.cities.length > 0
      ? `
    <section class="weather-strip" aria-label="六城当日天气预报">
      <div class="weather-head">
        <span class="wh-title">六城天气 · WORLD WEATHER</span>
        <span class="wh-date">${escapeHtml(data.weather.date_label)}</span>
      </div>
      <div class="weather-grid">
        ${data.weather.cities
          .map(
            (c) => `<div class="weather-cell">
          <div class="wc-city"><span>${escapeHtml(c.city)}</span><span class="wc-en">${escapeHtml(c.en || "")}</span></div>
          <span class="wc-temp">${escapeHtml(c.temp)}</span>
          <span class="wc-cond">${escapeHtml(c.condition)}${c.note ? ` · ${escapeHtml(c.note)}` : ""}</span>
        </div>`,
          )
          .join("")}
      </div>
    </section>`
      : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>THE GLOBE DAILY BRIEF · 每日简报 · ${escapeHtml(data.zhDate)}</title>
  <style>${NEWSPAPER_BASE_CSS}</style>
</head>
<body>
  <nav class="site-bar" aria-label="网站导航">
    <div class="sb-links">
      <a href="${latestHref}">最新一期</a>
      <span>·</span>
      <a href="${archiveHref}">往期归档</a>
      <span>·</span>
      <a href="${permalinkHref}">本期固定链接</a>
      <span>·</span>
      <a href="${mdHref}">Markdown 原稿</a>
    </div>
    <div>${focusBadge}<span>期号：${escapeHtml(data.date)}</span></div>
  </nav>

  <main class="sheet">
    <header class="masthead">
      <div class="kicker">
        <span>GLOBAL DAILY NEWS</span>
        <span>${escapeHtml(data.enDateUpper)}</span>
      </div>
      <h1>THE GLOBE DAILY BRIEF</h1>
      <div class="sub-cn">每日简报</div>
      <div class="dateline">
        <span>${escapeHtml(data.zhDateline)}</span>
        <span class="motto">— ${escapeHtml(data.slogan)} —</span>
        <span class="edition">GLOBAL EDITION</span>
      </div>
      <div class="credits">
        <span><span class="role">主编：</span>乱来</span>
        <span data-model-id="${escapeHtml(data.modelId)}"><span class="role">责任编辑：</span>${escapeHtml(data.modelId)}</span>
      </div>
    </header>

    <nav class="index" aria-label="栏目索引">
      <a href="#sec-lead">01 头版头条</a>
      <a href="#sec-geo">02 地缘·国际</a>
      <a href="#sec-markets">03 财经·市场</a>
      <a href="#sec-tech">04 科技·AI</a>
      <a href="#sec-society">05 社会·世界各地</a>
    </nav>

    <section class="audio-bar" id="audio-bar" aria-label="语音播报">
      <div class="audio-head">
        <div class="audio-title-wrap">
          <span class="audio-title">语音播报 · AUDIO EDITION</span>
          <span class="audio-status" id="audio-status">晓晓主播 · AI 音频播报</span>
        </div>
        <div class="audio-tools">
          <button type="button" class="audio-btn speed-btn" data-rate="0.9">0.9x</button>
          <button type="button" class="audio-btn speed-btn active" data-rate="1">1.0x</button>
          <button type="button" class="audio-btn speed-btn" data-rate="1.25">1.25x</button>
          <button type="button" class="audio-btn speed-btn" data-rate="1.5">1.5x</button>
          <button type="button" class="audio-btn" id="mode-toggle">切换逐条跟读</button>
        </div>
      </div>
      <div id="mp3-panel">
        <audio id="brief-audio" class="audio-native" controls preload="metadata" src="${escapeHtml(audioHref)}">
          您的浏览器暂不支持音频播放。
        </audio>
      </div>
      <div class="tts-controls" id="tts-panel">
        <button type="button" class="audio-btn primary" id="tts-play">▶ 开始朗读</button>
        <button type="button" class="audio-btn" id="tts-prev">⏮ 上一条</button>
        <button type="button" class="audio-btn" id="tts-next">⏭ 下一条</button>
        <button type="button" class="audio-btn" id="tts-stop">⏹ 停止</button>
        <span class="tts-now" id="tts-now">点击「开始朗读」逐条播报并高亮正文</span>
      </div>
    </section>
    ${weatherStripHtml}

    <section class="lede" aria-label="今日要点">
      <div class="tag">今日要点</div>
      <p>${escapeHtml(data.lede)}</p>
    </section>

    <section class="section" id="sec-lead">
      <div class="section-head">
        <h2 class="section-title"><span class="num">01</span><span class="cn">头版头条</span></h2>
        <div class="section-deck">FRONT PAGE LEAD · 当日最核心全球事件</div>
      </div>
      <div class="lead-grid${data.lead.side_items.length ? "" : " solo"}">
        <article class="lead-main">
          <div class="kicker-tag">NO.${leadNo} · ${escapeHtml(data.lead.kicker)}</div>
          <h2>${escapeHtml(data.lead.headline_en)}</h2>
          ${data.lead.standfirst ? `<p class="standfirst">${escapeHtml(data.lead.standfirst)}</p>` : ""}
          ${data.lead.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("\n          ")}
          ${figuresHtml}
          ${analysisHtml}
          ${renderMeta(data.lead)}
        </article>
        ${sideHtml}
      </div>
    </section>

    ${renderSection("sec-geo", "02", "地缘·国际", "GEOPOLITICS & WORLD AFFAIRS", data.sections.geopolitics, "story-grid-3")}
    ${renderSection("sec-markets", "03", "财经·市场", "ECONOMY & GLOBAL MARKETS", data.sections.markets, "story-grid-2", marketStripHtml)}
    ${renderSection("sec-tech", "04", "科技·AI", "TECHNOLOGY & ARTIFICIAL INTELLIGENCE", data.sections.tech, "story-grid-2")}
    ${renderSection("sec-society", "05", "社会·世界各地", "SOCIETY & GLOBAL DISPATCHES", data.sections.society, "story-grid-2")}

    <footer class="footer">
      <div class="ft-left">
        <div>${escapeHtml(data.data_window)}</div>
        <div>${escapeHtml(data.disclaimer)}</div>
      </div>
      <div class="ft-right">
        <div>THE GLOBE DAILY BRIEF</div>
        <div><a href="${archiveHref}">浏览全部往期归档 →</a></div>
      </div>
    </footer>
  </main>
  <script>
  (function () {
    var audioEl = document.getElementById("brief-audio");
    var mp3Panel = document.getElementById("mp3-panel");
    var ttsPanel = document.getElementById("tts-panel");
    var statusEl = document.getElementById("audio-status");
    var modeBtn = document.getElementById("mode-toggle");
    var playBtn = document.getElementById("tts-play");
    var prevBtn = document.getElementById("tts-prev");
    var nextBtn = document.getElementById("tts-next");
    var stopBtn = document.getElementById("tts-stop");
    var nowEl = document.getElementById("tts-now");
    var speedBtns = Array.prototype.slice.call(document.querySelectorAll(".speed-btn"));

    var rate = 1.0;
    var mp3Available = true;
    var mode = "mp3";
    var segments = [];
    var currentIdx = -1;
    var speaking = false;
    var paused = false;

    function buildSegments() {
      var list = [];
      var lede = document.querySelector(".lede");
      if (lede) {
        var ledeP = lede.querySelector("p");
        if (ledeP && ledeP.textContent.trim()) {
          list.push({ el: lede, label: "今日要点", text: "今日要点。" + ledeP.textContent.trim() });
        }
      }
      var weather = document.querySelector(".weather-strip");
      if (weather) {
        var cells = weather.querySelectorAll(".weather-cell");
        var wTexts = [];
        cells.forEach(function (c) {
          var city = (c.querySelector(".wc-city span") || {}).textContent || "";
          var temp = (c.querySelector(".wc-temp") || {}).textContent || "";
          var cond = (c.querySelector(".wc-cond") || {}).textContent || "";
          if (city) wTexts.push(city + "，" + cond + "，" + temp);
        });
        if (wTexts.length) {
          list.push({ el: weather, label: "六城天气预报", text: "六城当日天气预报。" + wTexts.join("；") });
        }
      }
      var leadMain = document.querySelector(".lead-main");
      if (leadMain) {
        var ps = Array.prototype.slice.call(leadMain.querySelectorAll("p")).map(function (p) { return p.textContent.trim(); }).filter(Boolean);
        if (ps.length) {
          list.push({ el: leadMain, label: "头版头条", text: "头版头条。" + ps.join(" ") });
        }
      }
      var items = document.querySelectorAll(".side-item, .story");
      items.forEach(function (el, idx) {
        var p = el.querySelector("p");
        var no = (el.querySelector(".story-no") || {}).textContent || ("第" + (idx + 2) + "条");
        if (p && p.textContent.trim()) {
          list.push({ el: el, label: no, text: p.textContent.trim() });
        }
      });
      return list;
    }

    function clearHighlight() {
      document.querySelectorAll(".reading-now").forEach(function (el) {
        el.classList.remove("reading-now");
      });
    }

    function stopTts() {
      speaking = false;
      paused = false;
      currentIdx = -1;
      clearHighlight();
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      playBtn.textContent = "▶ 开始朗读";
      nowEl.textContent = "已停止，点击「开始朗读」重新收听";
    }

    function pickZhVoice() {
      if (!("speechSynthesis" in window)) return null;
      var voices = window.speechSynthesis.getVoices() || [];
      return (
        voices.find(function (v) { return /zh[-_]?CN/i.test(v.lang) && /Xiaoxiao|Yunxi|Neural|Natural/i.test(v.name); }) ||
        voices.find(function (v) { return /zh[-_]?CN/i.test(v.lang); }) ||
        voices.find(function (v) { return /^zh/i.test(v.lang); }) ||
        null
      );
    }

    function speakIndex(idx) {
      if (!("speechSynthesis" in window)) {
        nowEl.textContent = "当前环境不支持浏览器内置语音，可点右上角「在浏览器中打开」收听";
        return;
      }
      if (!segments.length) segments = buildSegments();
      if (idx < 0) idx = 0;
      if (idx >= segments.length) {
        stopTts();
        nowEl.textContent = "本期已全部朗读完毕";
        return;
      }
      window.speechSynthesis.cancel();
      clearHighlight();
      currentIdx = idx;
      speaking = true;
      paused = false;
      var seg = segments[idx];
      seg.el.classList.add("reading-now");
      try { seg.el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
      nowEl.textContent = "正在朗读：" + seg.label + "（" + (idx + 1) + "/" + segments.length + "）";
      playBtn.textContent = "⏸ 暂停";

      var utter = new SpeechSynthesisUtterance(seg.text);
      utter.lang = "zh-CN";
      utter.rate = rate;
      var voice = pickZhVoice();
      if (voice) utter.voice = voice;
      utter.onend = function () {
        if (speaking && !paused && currentIdx === idx) {
          speakIndex(idx + 1);
        }
      };
      utter.onerror = function () {
        if (speaking && currentIdx === idx) {
          stopTts();
          nowEl.textContent = "浏览器朗读受限，建议改用系统浏览器或切换 MP3 播报";
        }
      };
      window.speechSynthesis.speak(utter);
    }

    function setMode(nextMode, reason) {
      mode = nextMode;
      if (mode === "mp3" && mp3Available) {
        stopTts();
        mp3Panel.style.display = "block";
        ttsPanel.classList.remove("show");
        statusEl.textContent = "晓晓主播 · AI 音频播报";
        modeBtn.textContent = "切换逐条跟读";
      } else {
        if (audioEl) { try { audioEl.pause(); } catch (e) {} }
        mp3Panel.style.display = "none";
        ttsPanel.classList.add("show");
        statusEl.textContent = reason || "浏览器逐条朗读模式";
        modeBtn.textContent = mp3Available ? "返回 MP3 播报" : "浏览器朗读";
        modeBtn.style.display = mp3Available ? "" : "none";
      }
    }

    if (audioEl) {
      audioEl.addEventListener("error", function () {
        mp3Available = false;
        setMode("tts", "本期暂无离线音频 · 已自动切换为浏览器实时朗读");
      });
    }

    speedBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        rate = parseFloat(btn.getAttribute("data-rate")) || 1.0;
        speedBtns.forEach(function (b) { b.classList.toggle("active", b === btn); });
        if (audioEl) audioEl.playbackRate = rate;
        if (speaking && !paused && currentIdx >= 0) {
          speakIndex(currentIdx);
        }
      });
    });

    modeBtn.addEventListener("click", function () {
      setMode(mode === "mp3" ? "tts" : "mp3");
    });

    playBtn.addEventListener("click", function () {
      if (!("speechSynthesis" in window)) {
        nowEl.textContent = "当前环境不支持浏览器内置语音，可点右上角「在浏览器中打开」收听";
        return;
      }
      if (!speaking) {
        speakIndex(currentIdx >= 0 ? currentIdx : 0);
      } else if (!paused) {
        paused = true;
        window.speechSynthesis.pause();
        playBtn.textContent = "▶ 继续朗读";
      } else {
        paused = false;
        window.speechSynthesis.resume();
        playBtn.textContent = "⏸ 暂停";
      }
    });

    prevBtn.addEventListener("click", function () {
      speakIndex(currentIdx > 0 ? currentIdx - 1 : 0);
    });
    nextBtn.addEventListener("click", function () {
      speakIndex(currentIdx >= 0 ? currentIdx + 1 : 0);
    });
    stopBtn.addEventListener("click", stopTts);
    window.addEventListener("beforeunload", stopTts);
  })();
  </script>
</body>
</html>
`;
}

export function renderBriefMarkdown(data) {
  const lines = [];
  lines.push(`# THE GLOBE DAILY BRIEF · 每日简报（${data.zhDate}）`);
  lines.push("");
  lines.push(`- 日期：${data.zhDateline}`);
  lines.push(`- 主编：乱来`);
  lines.push(`- 责任编辑：${data.modelId}`);
  if (data.customFocus) {
    lines.push(`- 本期特刊重心：${data.customFocus}`);
  }
  lines.push("");
  lines.push("## 今日要点");
  lines.push("");
  lines.push(data.lede);
  lines.push("");

  if (data.weather && Array.isArray(data.weather.cities) && data.weather.cities.length > 0) {
    lines.push(`## 六城当日天气预报（${data.weather.date_label}）`);
    lines.push("");
    lines.push("| 城市 | 天气 | 气温 | 备注 |");
    lines.push("| :--- | :--- | :--- | :--- |");
    for (const c of data.weather.cities) {
      lines.push(`| ${c.city} | ${c.condition} | ${c.temp} | ${c.note || "—"} |`);
    }
    lines.push("");
  }

  lines.push("## 01 头版头条");
  lines.push("");
  lines.push(`### ${data.lead.headline_en}`);
  if (data.lead.standfirst) {
    lines.push("");
    lines.push(`> ${data.lead.standfirst}`);
  }
  for (const p of data.lead.paragraphs) {
    lines.push("");
    lines.push(p);
  }
  if (data.lead.analysis) {
    lines.push("");
    lines.push(`**评论/分析摘录（${data.lead.analysis.media}）**：${data.lead.analysis.text}${data.lead.analysis.url ? `（[查看来源](${data.lead.analysis.url})）` : ""}`);
  }
  lines.push("");
  lines.push(`来源：${data.lead.source} · ${data.lead.time_ago}${data.lead.url ? ` · [阅读原文](${data.lead.url})` : ""}`);
  lines.push("");

  for (const item of data.lead.side_items) {
    lines.push(`### ${item.headline_en}`);
    lines.push(item.summary_zh);
    lines.push(`来源：${item.source} · ${item.time_ago}${item.url ? ` · [阅读原文](${item.url})` : ""}`);
    lines.push("");
  }

  const pushSection = (heading, items, extra = "") => {
    lines.push(`## ${heading}`);
    lines.push("");
    if (extra) {
      lines.push(extra);
      lines.push("");
    }
    for (const item of items) {
      lines.push(`### ${item.headline_en}`);
      lines.push(item.summary_zh);
      lines.push(`来源：${item.source} · ${item.time_ago}${item.url ? ` · [阅读原文](${item.url})` : ""}`);
      lines.push("");
    }
  };

  pushSection("02 地缘·国际", data.sections.geopolitics);

  const marketTable = [
    `### 行情速览（${data.markets_strip.as_of}）`,
    "",
    "| 指标 | 最新数值 | 变动 |",
    "| :--- | :--- | :--- |",
    ...data.markets_strip.items.map((m) => `| ${m.name} | ${m.value} | ${m.change}${m.note ? `（${m.note}）` : ""} |`),
  ].join("\n");

  pushSection("03 财经·市场", data.sections.markets, marketTable);
  pushSection("04 科技·AI", data.sections.tech);
  pushSection("05 社会·世界各地", data.sections.society);

  lines.push("---");
  lines.push("");
  lines.push(data.data_window);
  lines.push("");
  lines.push(data.disclaimer);
  lines.push("");

  return lines.join("\n");
}

export function renderArchiveHtml(issues) {
  const dateInfo = getBeijingDateInfo();
  const rows = issues.length
    ? issues
        .map(
          (item) => `<div class="archive-row">
            <div class="archive-date">${escapeHtml(item.date)}</div>
            <div>
              <a class="archive-title" href="./issues/${escapeHtml(item.date)}/brief.html">${escapeHtml(item.headline_en || item.zhDate || item.date)}</a>
              <span class="archive-sub">${item.customFocus ? `【特刊：${escapeHtml(item.customFocus)}】` : ""}${escapeHtml(item.lede || "")}</span>
            </div>
            <div class="archive-actions">
              <a href="./issues/${escapeHtml(item.date)}/brief.html">网页版</a>
              ${item.hasMarkdown ? `<a href="./issues/${escapeHtml(item.date)}/brief.md">Markdown</a>` : ""}
            </div>
          </div>`,
        )
        .join("\n")
    : `<p style="color:var(--muted);padding:20px 0;">暂无已发布的期数。在 Antigravity 云端触发一次运行后，第一期报纸就会出现在这里。</p>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>往期归档 · THE GLOBE DAILY BRIEF · 每日简报</title>
  <style>${NEWSPAPER_BASE_CSS}</style>
</head>
<body>
  <nav class="site-bar" aria-label="网站导航">
    <div class="sb-links">
      <a href="./index.html">← 返回最新一期</a>
      <span>·</span>
      <a href="./archive.html">往期归档</a>
    </div>
    <div>共收录 ${issues.length} 期</div>
  </nav>

  <main class="sheet">
    <header class="masthead">
      <div class="kicker">
        <span>GLOBAL DAILY NEWS · ARCHIVE</span>
        <span>${escapeHtml(dateInfo.enDateUpper)}</span>
      </div>
      <h1>THE GLOBE DAILY BRIEF</h1>
      <div class="sub-cn">每日简报 · 往期归档</div>
      <div class="dateline">
        <span>累计收录 ${issues.length} 期</span>
        <span class="motto">— Every edition preserved in chronological order —</span>
        <span class="edition">ARCHIVE</span>
      </div>
      <div class="credits">
        <span><span class="role">主编：</span>乱来</span>
        <span><span class="role">更新频率：</span>每日北京时间 07:30 自动发行</span>
      </div>
    </header>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title"><span class="num">ARCHIVE</span><span class="cn">全部已发行期数</span></h2>
        <div class="section-deck">点击任意期数可打开当日报纸网页版或 Markdown 原稿</div>
      </div>
      <div class="archive-list">
        ${rows}
      </div>
    </section>
  </main>
</body>
</html>
`;
}

export function renderWelcomeHtml() {
  const dateInfo = getBeijingDateInfo();
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>THE GLOBE DAILY BRIEF · 每日简报 · 创刊准备中</title>
  <style>${NEWSPAPER_BASE_CSS}</style>
</head>
<body>
  <main class="sheet">
    <header class="masthead">
      <div class="kicker">
        <span>GLOBAL DAILY NEWS</span>
        <span>${escapeHtml(dateInfo.enDateUpper)}</span>
      </div>
      <h1>THE GLOBE DAILY BRIEF</h1>
      <div class="sub-cn">每日简报</div>
      <div class="dateline">
        <span>${escapeHtml(dateInfo.zhDateline)}</span>
        <span class="motto">— A concise record of a changing world —</span>
        <span class="edition">GLOBAL EDITION</span>
      </div>
      <div class="credits">
        <span><span class="role">主编：</span>乱来</span>
        <span><span class="role">状态：</span>创刊准备就绪</span>
      </div>
    </header>

    <section class="lede">
      <div class="tag">创刊提示</div>
      <p>你的每日简报网页已经成功上线！接下来只需在 <strong>antigravity.google</strong> 中连接本 GitHub 仓库并触发一次云端定时任务，几分钟后刷新本页，就会自动呈现第一份完整报纸。此后每天北京时间早上 07:30 自动出报，朋友收藏当前网址即可每日阅览。</p>
    </section>
  </main>
</body>
</html>
`;
}

export function collectArchiveMetadata(docsDir) {
  const issuesDir = path.join(docsDir, "issues");
  if (!fs.existsSync(issuesDir)) return [];

  const dirs = fs
    .readdirSync(issuesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => b.localeCompare(a));

  const records = [];
  for (const date of dirs) {
    const issueDir = path.join(issuesDir, date);
    const htmlPath = path.join(issueDir, "brief.html");
    if (!fs.existsSync(htmlPath)) continue;

    const jsonPath = path.join(issueDir, "brief.json");
    const mdPath = path.join(issueDir, "brief.md");
    let meta = {
      date,
      zhDate: date,
      headline_en: `Daily Brief (${date})`,
      lede: "",
      customFocus: "",
      modelId: "",
      hasMarkdown: fs.existsSync(mdPath),
    };

    if (fs.existsSync(jsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
        meta = {
          date,
          zhDate: parsed.zhDate || date,
          headline_en: parsed.lead?.headline_en || meta.headline_en,
          lede: parsed.lede || "",
          customFocus: parsed.customFocus || "",
          modelId: parsed.modelId || "",
          hasMarkdown: fs.existsSync(mdPath),
        };
      } catch {
        // fallback to basic meta
      }
    }
    records.push(meta);
  }
  return records;
}

export function rebuildSiteFiles(docsDir) {
  fs.mkdirSync(docsDir, { recursive: true });
  const issues = collectArchiveMetadata(docsDir);
  fs.writeFileSync(path.join(docsDir, "issues.json"), JSON.stringify(issues, null, 2), "utf8");
  fs.writeFileSync(path.join(docsDir, "archive.html"), renderArchiveHtml(issues), "utf8");

  if (issues.length === 0) {
    fs.writeFileSync(path.join(docsDir, "index.html"), renderWelcomeHtml(), "utf8");
    return issues;
  }

  const latest = issues[0];
  const latestJsonPath = path.join(docsDir, "issues", latest.date, "brief.json");
  const latestHtmlPath = path.join(docsDir, "issues", latest.date, "brief.html");

  if (fs.existsSync(latestJsonPath)) {
    const parsed = JSON.parse(fs.readFileSync(latestJsonPath, "utf8"));
    fs.writeFileSync(path.join(docsDir, "index.html"), renderBriefHtml(parsed, { isRootIndex: true }), "utf8");
  } else {
    const html = fs.readFileSync(latestHtmlPath, "utf8");
    fs.writeFileSync(path.join(docsDir, "index.html"), html, "utf8");
  }
  return issues;
}
