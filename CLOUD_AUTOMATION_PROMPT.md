# Antigravity 云端定时任务提示词（直接复制使用）

在 `antigravity.google`（或 Antigravity App 的云端 Automations）中新建定时任务时：
- **关联仓库**：选择你在 GitHub 上新建的本仓库（`main` 分支）
- **定时规则**：每天北京时间 `07:30`（`Asia/Shanghai`）
- **任务指令（直接整段复制粘贴）**：

---

```text
请先阅读仓库根目录的 EDITORIAL_GUIDE.md，并严格按其中的采编标准、信源红线、8 项财经行情指标和 JSON 格式要求，制作并发布今天的《THE GLOBE DAILY BRIEF · 每日简报》：

1. 按北京时间（Asia/Shanghai）确定今日日期 YYYY-MM-DD。
2. 联网检索过去 24–48 小时全球权威媒体与官方机构的最新新闻（严禁被禁信源，且**单一信息源不得超过全篇幅总条目数的 40%**），以及最近一个交易日的全部 8 项财经行情收盘/尾市数据和 **6 城当日天气预报（上海、巴黎、伦敦、东京、纽约、芝加哥）**。
3. 将完整结构化内容写入 docs/issues/YYYY-MM-DD/brief.json（modelId 字段填你本次实际运行的模型名称，主编保持默认「乱来」）。
4. 运行命令 `node scripts/render-issue.mjs docs/issues/YYYY-MM-DD/brief.json`，自动生成报纸网页版、Markdown 原稿、最新首页与往期归档。
5. 核对生成的 docs/issues/YYYY-MM-DD/brief.html 和 docs/index.html 无报错后，将 docs/ 的变更提交并推送到 main 分支，触发 GitHub Pages 自动上线。
6. 完成后简要汇报今日头条标题与已发布的期号。
```

---

## 某天想临时修改内容重心怎么说？

不需要改定时任务！直接在手机或网页版 `antigravity.google` 打开连接到本仓库的对话，发一句类似的话即可：

- **例 1（调整主题）**：
  > 请按 `EDITORIAL_GUIDE.md` 重新制作今天（北京时间）的每日简报：**今天重点关注人工智能、半导体和美联储动向，总量 12 条即可**，在 `customFocus` 写上“AI与美联储专题”，然后运行 `node scripts/render-issue.mjs` 并推送到 `main` 分支更新网页。

- **例 2（补充某条新闻）**：
  > 请在今天已发布的 `docs/issues/YYYY-MM-DD/brief.json` 里补充一条关于「某某事件」的新闻（权威媒体来源），然后运行 `node scripts/render-issue.mjs` 并推送到 `main` 分支覆盖更新网页。
