# THE GLOBE DAILY BRIEF · 每日简报（自动网页版）

这是一个**不需要租服务器、不用自己写代码、电脑关机也能每天早上 07:30 自动出报**的静态报纸网站：
- **每天自动写报**：由 **Antigravity 云端定时任务（Cloud Automations）** 在云端自动检索新闻、生成报纸并推送到本仓库；
- **固定公开网址**：由 **GitHub Pages** 免费托管，朋友收藏同一个网址就能每天看最新一期，还能翻看「往期归档」；
- **随时改重心 / 随时停用**：手机发一句话就能重写当天专题；不想发了点两下开关即可彻底下线。

---

## 首次上线只需 3 步（全程点鼠标）

### 第 1 步：把本项目放到你的 GitHub 新仓库
1. 登录 [GitHub](https://github.com/)，点击右上角 **`+`** → **New repository**。
2. 仓库名填一个好记的名字（例如 `daily-brief`），权限选 **Public**（免费版 GitHub Pages 需要公开仓库），**不要**勾选 Add a README，点击 **Create repository**。
3. 把页面上显示的仓库地址（形如 `https://github.com/你的用户名/daily-brief.git`）发给 Antigravity，我可以帮你把本文件夹一键推送上去；或者你自己在本目录执行：
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "init: daily brief web"
   git remote add origin https://github.com/你的用户名/daily-brief.git
   git push -u origin main
   ```

### 第 2 步：开启免费的 GitHub Pages 网页（2 次点击）
1. 进入你的 GitHub 仓库页面，点击顶部 **Settings** → 左侧 **Pages**。
2. 在 **Build and deployment → Source** 下拉框里，选择 **GitHub Actions**。
3. 点击顶部 **Actions** → 左侧 **发布每日简报网页（GitHub Pages）** → 点击右侧 **Run workflow** 测试发布一次。
4. 约 30 秒后变绿，点开显示的地址（形如 `https://你的用户名.github.io/daily-brief/`），就能看到「创刊准备就绪」的报纸页面了——**这个网址就是以后分享给朋友的永久固定网址**！

### 第 3 步：在 Antigravity 云端开启每天 07:30 自动发报
1. 打开 [antigravity.google](https://antigravity.google)（或 Antigravity 手机 App / 桌面端）。
2. 连接你的 GitHub 账号，并授权访问刚才新建的 `daily-brief` 仓库。
3. 进入 **Automations（定时任务）**，新建一个云端定时任务：
   - **关联仓库**：选择 `daily-brief`（`main` 分支）
   - **频率与时间**：每天 **07:30**，时区选 **`Asia/Shanghai`（北京时间）**
   - **任务指令**：完整复制本仓库里的 [`CLOUD_AUTOMATION_PROMPT.md`](./CLOUD_AUTOMATION_PROMPT.md) 中的提示词粘贴进去。
4. 先点一次 **Run Now（立即测试运行）**。几分钟后刷新你的 `github.io` 网址，第一份正式报纸就会自动上线！

---

## 日常怎么随时调整某天的内容重心？

平时完全不用管它，每天早上 7:30 自动出报。
如果某天你想改主题（例如“今天只看科技和美股”或“重点追踪某件大事”）：
- 直接打开手机或网页版 `antigravity.google`，进入连着 `daily-brief` 仓库的对话，发一句话告诉它你想要的重心（参考 [`CLOUD_AUTOMATION_PROMPT.md`](./CLOUD_AUTOMATION_PROMPT.md) 里的示例），让它重跑 `node scripts/render-issue.mjs` 并推送到 `main`；
- 约 1–2 分钟后，网页就会自动刷新成你定制的版本，**朋友打开的还是同一个网址**。

---

## 不想发了怎么快速取消？（0 扣费风险）

本方案**没有租用任何云主机/VPS**，不存在忘记关机被扣服务器费的风险。随时可以按需停用：

1. **只暂停每日自动更新（保留已有往期报纸）**：
   - 打开 `antigravity.google` → **Automations** → 把每日简报的开关关闭（Disable）或删除任务。
2. **彻底下线网页（让网址立刻失效）**：
   - 打开 GitHub 仓库 → **Settings → Pages** → 点击 **Unpublish site**（或直接把仓库改为 Private / 删除仓库），网页立刻下线，不留任何残留。
