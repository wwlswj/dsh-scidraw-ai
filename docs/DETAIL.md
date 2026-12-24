# SciDraw AI · 科研绘图（DeepSeek Harness 移植版）

本插件把 [TopLocalAI/scidraw-plugins](https://github.com/TopLocalAI/scidraw-plugins) 的 SciDraw AI 插件从 Codex / Claude Code 移植到 DeepSeek Harness（DSH）0.3。

## 它能做什么

安装并连接账号后，你可以直接在对话中要求 DSH：

- 画论文插图、系统框架图、机理示意图、图形摘要（`generate_figure`，可用 `edit_figure` 按指令修改）。
- 根据你提供的数据和表格画数据图表（`generate_chart`，只用真实数据，不编造数据点）。
- 把图转换为 SVG、PPTX、PNG、PDF、TIFF，或在需要时选择保留可编辑文字的 SVG 导出（`convert_figure`）。
- 查询生成进度与账户余额（`get_job`、`get_credit_balance`）。

插件内置四份 SciDraw 技能文档，由 DSH 的技能系统直接提供：`scidraw-onboarding`、`scidraw-figures`、`scidraw-charts`、`scidraw-export`。

## 连接账号（OAuth）

1. 打开 DSH 的「插件」页，在 **SciDraw AI 账号** 卡片点击 **连接 SciDraw AI**。
2. DSH 会在系统浏览器打开 SciDraw 的授权页面；登录并允许授权后回到 DSH。
3. 连接成功会显示「已连接」。插件不需要、也不会向你索要 SciDraw 密码、API key 或 token。
4. 可以在同一卡片退出登录，退出会删除本机保存的授权。

凭据由 DSH 的 `mcp-client` 管理，保存为本地 OAuth 凭据 `mcp-client/scidraw-ai`。本插件不读取或转发该凭据。

## 计费提醒

- 工具连到 `https://sci-draw.com/api/mcp`，生成、编辑、转换会消耗 SciDraw 账号积分；具体费率以 SciDraw 服务为准。
- 仅供连接验证时使用免费余额查询即可，不要为测试生成图片。
- 请勿把未发表论文、受限数据或涉密材料直接输入外部绘图服务；上传前请按所在单位与期刊的要求自查。
- AI 生成的图中文字、数值、图例与科学含义需要作者本人复核。

## 在 DSH 中如何实现

上游仓库只有插件清单、MCP 地址和四份技能 markdown，没有本地绘图代码。本移植版新增 `host.js`：

- 激活时通过 `ctx.mcpManager.register('scidraw-ai', { transport: 'streamable-http', url: 'https://sci-draw.com/api/mcp', oauth: { credentialKey: 'mcp-client/scidraw-ai' } })` 注册远程 MCP 服务器；
- 使用 DSH 的 `mcp-client` 完成浏览器 OAuth 登录、凭据保存、断线重连与工具发现；
- 可选地在「插件」页注册账号卡片，支持连接、取消授权和退出登录；
- 通过 `ctx.skills.registerProvider` 提供包内四份技能，所有工具名前缀为 `mcp__scidraw-ai__`。

## 已知边界

- HTTP 错误 401 通常表示授权过期：在插件页重新连接即可；403 请检查账号状态与余额。
- 单次生成可能需要几十秒；插件沿用 SciDraw 的异步任务约定，通过 `get_job` 轮询，不要重复提交同一生成任务。
- 这是第三方科研绘图服务，不是本地绘图引擎，也不提供任何结果或审稿接收保证。
