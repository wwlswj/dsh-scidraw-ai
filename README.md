# SciDraw AI for DeepSeek Harness

这是 [TopLocalAI/scidraw-plugins](https://github.com/TopLocalAI/scidraw-plugins) 中 Codex / Claude Code 版 **SciDraw AI** 插件的 DeepSeek Harness 移植版。

上游仓库只有两个宿主清单、一个远程 MCP 服务器声明和四份技能文档，没有可执行的插件代码。本插件把这些上游能力接到 DSH 0.3 的正式扩展点上：

![SciDraw AI 在 DeepSeek Harness 插件页中显示已连接](./assets/screenshot-1.png)

| 上游内容 | DSH 中的实现 |
| --- | --- |
| `.mcp.json` → `https://sci-draw.com/api/mcp` | `host.js` 在激活时调用 `ctx.mcpManager.register(...)` 注册 Streamable HTTP + OAuth 服务器 |
| Codex / Claude Code 的 OAuth 引导 | 复用 DSH 的 `mcp-client`：首次使用时在系统浏览器打开 SciDraw 授权页，凭据只保存在本机 profile |
| 插件账号入口（上游没有对应物） | 可选注册 `mcpAccounts`，在「插件」页展示 SciDraw AI 账号状态和连接 / 退出按钮 |
| `skills/scidraw-*` 四份技能 | 从本包内发现并通过 `ctx.skills` 注册，不写入用户技能目录；工具名适配为 `mcp__scidraw-ai__*` |
| Codex / Claude Code 的 `marketplace.json`、`plugin.json` | 改为 DSH 的 `package.json`（`dsh.bundle.patch`、`icon`、`locale`）和 `cordis.patch.yml` |

## 功能

- **科研插图**：示意图、机理图、期刊封面图、图形摘要等（`generate_figure`、`edit_figure`）。
- **数据图表**：柱状图、折线图、散点图、箱线图、热图、雷达图、森林图等（`generate_chart`）。
- **导出与转换**：SVG、PPTX、PNG、PDF、TIFF（600 DPI 等）以及可编辑文字的导出流程（`convert_figure`）。
- **查询任务与余额**：`get_job`、`get_credit_balance`。

## 安装与使用

### 从 GitHub 安装

在 DSH 中通过 Git 仓库安装：

```sh
dsh plugin --profile desktop add https://github.com/wwlswj/dsh-scidraw-ai
```

也可以在 DSH Desktop 的「插件 → 添加插件」中填写仓库地址；待 awesome-dsh-plugin / dsh-market 收录后，还可以直接在插件市场搜索 **SciDraw AI · 科研绘图** 一键安装。

### 连接与使用

1. 插件激活后，在「插件」页的 **SciDraw AI 账号** 中点击 **连接 SciDraw AI**，在打开的浏览器页面完成登录与授权。
2. 直接告诉 DSH 你要画的科研图或数据图表，例如「帮我画一张多模态感知系统框架图，中文标注、干净的白底矢量风格」。四个 SciDraw 技能会自动引导工具调用。
3. 首次验证连接可只调用免费的 `get_credit_balance`，不要为了测试生成图片。生成图会消耗账号积分，失败按上游规则退款。
4. 不需要时，可在插件页的 SciDraw AI 账号卡片中退出登录或停用插件。

## 配置

默认连接 `https://sci-draw.com/api/mcp`，无需填写 API key。OAuth 凭据键为 `mcp-client/scidraw-ai`。

- 插件 id：`scidraw-ai`
- MCP server 名称：`scidraw-ai`
- DSH 工具名：`mcp__scidraw-ai__<原名>`
- 技能：`scidraw-onboarding`、`scidraw-figures`、`scidraw-charts`、`scidraw-export`

## 与上游的差异

- 所有 MCP 调用、授权、重连和工具发现由 DSH 的 `mcpManager` 统一完成；插件卸载/停用时自动清理注册。
- 四份技能的正文保持上游原意，仅将工具名改为 DSH 的全限定工具名，并放入包内由内置技能提供器加载。
- 新增 DSH 插件页的账号连接区块、中英文插件元数据和详情页。
- 未实现也未伪造 SciDraw 的绘图引擎。绘图的计费、渲染与导出质量由上游 `sci-draw.com` 服务决定；请在上传前去除敏感未发表数据，并核对生成结果的科学正确性。

## 许可

本移植保留上游 MIT 许可证与署名，见 `LICENSE` 与 `THIRD_PARTY_NOTICES.md`。
