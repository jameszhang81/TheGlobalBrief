---
name: the-global-brief
description: "一句话管理和发布《THE GLOBE DAILY BRIEF · 每日简报》在线报纸（https://jameszhang81.github.io/TheGlobalBrief/）。当用户要求出今天/某天的每日简报、重出特刊、修改或补充某条新闻、删除某期报纸、或同步发布到网页版时激活。"
---

# The Global Brief 云端一句话管理技能

本仓库对应用户的在线每日简报网站：
- **GitHub 仓库**：`https://github.com/jameszhang81/TheGlobalBrief`
- **固定公开网址**：`https://jameszhang81.github.io/TheGlobalBrief/`

## 工作原则

用户只需说一句自然语言（例如「今天重出报纸：重点关注 AI 与美联储」「在今天报纸里补一条某某新闻」「删掉 2026-12-30 那期」），无需再贴长提示词。收到后按以下流程执行：

1. **先读规范**：阅读仓库根目录的 `EDITORIAL_GUIDE.md`，严格遵守信源红线、**单一信源不超过全篇幅 40%**、**六城当日天气预报（上海、巴黎、伦敦、东京、纽约、芝加哥）**、8 项财经行情速览、英文原标题 + 中文摘要 + 原文链接，以及北京时间（`Asia/Shanghai`）日期规范。
2. **按意图处理**：
   - **新出 / 重出当日或专题特刊**：联网检索权威媒体最新报道（确保单一媒体占比 ≤ 40%）、六城当日天气预报与最近交易日 8 项行情数据，写入 `docs/issues/YYYY-MM-DD/brief.json`（`modelId` 填本次实际运行模型标识，临时主题写入 `customFocus`），运行 `node scripts/render-issue.mjs docs/issues/YYYY-MM-DD/brief.json`（若脚本提示信源超 40% 或天气缺城，必须补正后重跑至通过）。
   - **局部增改新闻**：读取 `docs/issues/YYYY-MM-DD/brief.json` 做局部修改后，重新运行 `node scripts/render-issue.mjs docs/issues/YYYY-MM-DD/brief.json`。
   - **删除整期报纸**：运行 `node scripts/delete-issue.mjs YYYY-MM-DD` 自动重建首页与往期归档。
3. **提交并推送上线**（优先走 `git push`，若云端定时任务遇 403 自动改走 `gh api` 通道）：
   ```bash
   node scripts/push-cloud.mjs "chore(brief): update YYYY-MM-DD"
   ```
4. **简明回报**：告知用户已完成的操作、期号/头条，并附上永久网址 `https://jameszhang81.github.io/TheGlobalBrief/`（提示约 30–60 秒后刷新生效）。
