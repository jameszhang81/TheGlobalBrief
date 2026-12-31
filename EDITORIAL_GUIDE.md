# 每日简报（THE GLOBE DAILY BRIEF）云端编采与发稿规范

本文件供 Antigravity 云端 Agent（或本地 Agent）在生成并发布每日简报网页版时严格遵循。

## 1. 日期与时区

- 一律以 **北京时间（`Asia/Shanghai`）** 确定当日日期 `YYYY-MM-DD`。
- 输出路径固定为 `docs/issues/YYYY-MM-DD/`。

## 2. 采编标准与信源红线

- **默认范围**：全球综合新闻，过去 24–48 小时内的公开报道，总量约 **18–22 条**，分五大栏目：
  1. `头版头条`（1 篇深度主稿 + 2–3 条侧栏重要新闻）
  2. `地缘·国际`（约 5 条）
  3. `财经·市场`（顶部必须包含 8 项固定行情速览 + 约 4 条财经新闻）
  4. `科技·AI`（约 4 条）
  5. `社会·世界各地`（约 4 条）
- **优先信源**：
  - 英文通讯社与主流大报/财经媒体：Reuters、AP、AFP、Bloomberg、Financial Times、The Wall Street Journal、BBC、The Guardian、CNBC、Al Jazeera、Nikkei、The Economist；
  - 中文主流媒体：新华社、人民网、央视、中新社、财新、第一财经、21 世纪经济报道、中国证券报、上海证券报、证券时报、东方财富、界面新闻、澎湃新闻；
  - 官方与多边机构：联合国、世界银行、IMF、IAEA、各国央行与统计/监管机构。
- **严禁信源（绝对不得引用或链接）**：
  - 美国之音（VOA）、自由亚洲电台（RFA）、大纪元（Epoch Times）、新唐人（NTDTV）、希望之声（Sound of Hope）、自媒体、内容农场、未署名转载或聚合号。
- **信源分散硬规矩（单一信源 ≤ 40%）**：
  - 所有新闻必须来自上述主流严肃媒体与官方机构，且**任何单一信息源（例如 The Guardian、Reuters、BBC 等）在整期报纸中占用的条目数不得超过全篇幅总条目数的 40%**（例如 20 条新闻中，同一家媒体最多只能占 8 条；建议尽量均衡分散在 6–10 家不同权威媒体）。
  - 渲染脚本 `scripts/render-issue.mjs` 会自动统计全篇信源占比；若任一媒体超过 40%，脚本会报错拦截，必须替换部分条目为其他主流媒体后重新渲染。
- **写法要求**：
  - 中文正文摘要，每条保留**英文原标题**（`headline_en`）。
  - 普通条目 2–3 句简洁中文摘要（事实 + 背景或影响），并附来源媒体、相对时间（如 `约 3 小时前`）与原文 URL。
  - **头版头条主稿**：扩写事实、背景、影响与 3 项关键数据卡（`key_figures`）；如有权威媒体评论/分析，放入 `analysis` 并标明媒体名和链接。
  - 如果用户在当次对话中指定了自定义内容重心（例如“今天只要科技，10 条”或“重点关注美联储”），按用户要求调整选题、条数或栏目比重，并将该要求简短写入 `customFocus` 字段。

## 3. 六城当日天气预报（每期固定项，缺一不可）

每期 `weather.cities` 必须包含以下 **6 座固定城市** 当日的天气预报（按当日当地时间白天/夜间气温区间，统一使用摄氏度 `°C`，纯文字无花哨图标）：

1. `上海`（SHANGHAI）
2. `巴黎`（PARIS）
3. `伦敦`（LONDON）
4. `东京`（TOKYO）
5. `纽约`（NEW YORK）
6. `芝加哥`（CHICAGO）

每城给出：`condition`（简短中文天气，如 `多云`、`小雨`、`晴`）、`temp`（最低/最高气温，如 `5°C / 12°C`）、`note`（可选简短风力或体感提示，如 `东北风3级`）。渲染脚本 `scripts/render-issue.mjs` 会自动校验 6 城是否齐全，缺城将报错拦截。

## 4. 财经行情速览（8 项固定指标，缺一不可）

每期 `markets_strip.items` 必须按顺序包含以下 8 项，使用最近一个交易日收盘/尾市数据（周末或休市时沿用上一交易日并在 `as_of` 注明日期）：

1. `标普 500`（点位 + 日/周百分比涨跌）
2. `纳斯达克`（点位 + 日/周百分比涨跌）
3. `10 年期美债收益率`（收益率水平 + 基点变化）
4. `布伦特原油`（美元/桶 + 百分比涨跌）
5. `黄金`（美元/盎司 + 百分比涨跌）
6. `美元指数（DXY）`（点位 + 百分比涨跌）
7. `人民币兑美元（USD/CNY）`（4 位有效小数 + 变动）
8. `日元兑美元（USD/JPY）`（1–2 位小数 + 变动）

## 5. `brief.json` 数据结构

将当日整理好的内容写入 `docs/issues/YYYY-MM-DD/brief.json`：

```json
{
  "date": "2026-12-30",
  "modelId": "<当前实际运行的精确模型标识>",
  "customFocus": "",
  "slogan": "A concise record of a changing world",
  "weather": {
    "date_label": "2026年12月30日 当日预报",
    "cities": [
      { "city": "上海", "condition": "多云", "temp": "5°C / 12°C", "note": "东北风3级" },
      { "city": "巴黎", "condition": "小雨", "temp": "3°C / 8°C", "note": "湿冷微风" },
      { "city": "伦敦", "condition": "阴转晴", "temp": "4°C / 9°C", "note": "西风4级" },
      { "city": "东京", "condition": "晴", "temp": "3°C / 11°C", "note": "干燥晴朗" },
      { "city": "纽约", "condition": "多云", "temp": "-1°C / 5°C", "note": "西北风3级" },
      { "city": "芝加哥", "condition": "阵雪", "temp": "-6°C / -1°C", "note": "寒风明显" }
    ]
  },
  "lede": "今日要点（2-3 句概括当日核心脉络）",
  "lead": {
    "kicker": "FRONT PAGE LEAD",
    "headline_en": "English Headline",
    "standfirst": "一句中文导语",
    "paragraphs": ["第一段事实", "第二段背景与影响", "第三段后续观察"],
    "key_figures": [
      { "label": "指标名", "value": "数值", "note": "简短说明" }
    ],
    "analysis": {
      "media": "Financial Times",
      "text": "权威媒体分析摘录（可选，无则设为 null）",
      "url": "https://..."
    },
    "source": "Reuters / Bloomberg",
    "time_ago": "约 2 小时前",
    "url": "https://...",
    "side_items": [
      {
        "headline_en": "English Headline",
        "summary_zh": "2-3 句中文摘要。",
        "source": "Reuters",
        "time_ago": "约 3 小时前",
        "url": "https://..."
      }
    ]
  },
  "markets_strip": {
    "as_of": "数据截至 2026年12月29日收盘",
    "items": [
      { "name": "标普 500", "value": "6,042.15", "change": "+0.32%（日）" },
      { "name": "纳斯达克", "value": "19,840.60", "change": "+0.48%（日）" },
      { "name": "10 年期美债收益率", "value": "4.28%", "change": "+3 bps" },
      { "name": "布伦特原油", "value": "$74.20", "change": "-0.45%（日）" },
      { "name": "黄金", "value": "$2,685.40", "change": "+0.22%（日）" },
      { "name": "美元指数（DXY）", "value": "106.42", "change": "+0.18%（日）" },
      { "name": "人民币兑美元（USD/CNY）", "value": "7.2485", "change": "-0.06%（日）" },
      { "name": "日元兑美元（USD/JPY）", "value": "154.60", "change": "+0.25%（日）" }
    ]
  },
  "sections": {
    "geopolitics": [],
    "markets": [],
    "tech": [],
    "society": []
  },
  "data_window": "统计窗口：截至 2026年12月30日（北京时间）过去 24–48 小时公开报道",
  "disclaimer": "本简报基于公开权威媒体与官方机构报道整理，仅供信息参考，不构成投资或政策建议。"
}
```

## 6. 一键渲染与发布步骤

写好 `docs/issues/YYYY-MM-DD/brief.json` 后，执行以下两步即可完成品牌基线排版、归档更新与自动上线（`scripts/push-cloud.mjs` 会优先执行 `git push origin main`，若云端无人值守沙盒遇 HTTP 403，会自动改走 GitHub 插件 `gh api` 通道原子提交到 `main`）：

```bash
node scripts/render-issue.mjs docs/issues/YYYY-MM-DD/brief.json
node scripts/push-cloud.mjs "chore(brief): publish YYYY-MM-DD"
```

推送到 `main` 分支后，GitHub Actions（`.github/workflows/deploy-pages.yml`）会在约 1 分钟内自动合成语音并更新 GitHub Pages 公开网页。

## 7. 一句话指令快捷响应规范

当用户只发来一句简短指令时（无论在网页版还是桌面端），自动按以下意图执行，无需让用户重复补充模板说明：

- **重出 / 定制某天特刊**（如「今天重出报纸：聚焦 AI 和美联储」「出一期 2026 年度大事特刊」）：
  - 默认以北京时间今天（`YYYY-MM-DD`）为期号，除非用户指定日期；
  - 把用户的主题简短写入 `customFocus`；
  - 仍严格遵守信源红线、**单一信源不超过全篇幅 40%**、**六城当日天气预报（上海、巴黎、伦敦、东京、纽约、芝加哥）**、英文原标题 + 中文摘要 + 原文链接，以及 8 项财经行情速览；
  - 运行 `node scripts/render-issue.mjs docs/issues/YYYY-MM-DD/brief.json` 并推送 `docs/` 到 `main`。
- **局部增删改某条新闻**（如「给今天的报纸补一条某某新闻」「把今天第 3 条删掉」）：
  - 先读取对应日期的 `docs/issues/YYYY-MM-DD/brief.json`，仅修改用户指明的部分；
  - 重新运行 `node scripts/render-issue.mjs` 并推送到 `main`。
- **删除整期报纸**（如「删掉 2026-12-30 那期报纸」）：
  - 运行 `node scripts/delete-issue.mjs YYYY-MM-DD` 自动重建首页与归档，然后提交并推送 `docs/` 到 `main`。

