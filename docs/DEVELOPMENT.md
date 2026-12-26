# 开发、测试与打包

## 1. 项目结构

```text
plugins/codex-dashboard/
├─ .codex-plugin/plugin.json    插件清单与界面元数据
├─ manage.ps1                   插件注册、服务、自启动与更新
├─ runtime/
│  ├─ server.mjs                HTTP/SSE、状态与会话轮询
│  ├─ metrics.mjs               本地会话日志解析与聚合
│  ├─ codex.mjs                 CDP 连接、独立 Codex 启动与注入
│  ├─ launch-codex.ps1          校验官方 Codex Store 包并启动独立 profile
│  ├─ composer.mjs              输入区与侧栏挂载点识别
│  ├─ ui.mjs                    浏览器/侧栏/输入区界面渲染
│  ├─ dashboard.css             Shadow DOM 界面样式
│  └─ update.mjs                Codex/插件版本更新跟随
├─ skills/codex-usage-dashboard/SKILL.md
└─ test/                        Node 内置测试

launcher/
├─ CodexDashboardLauncher.cs     原生 WinForms/Win32 启动器源码
└─ build-launcher.ps1            使用 .NET Framework csc 编译

manage.ps1                       根管理脚本、快捷方式与插件市场
install.ps1 / install.cmd        安装入口
CodexDashboardLauncher.exe       预编译启动器
scripts/build-release.ps1        生成含便携 Node 的一键安装包
runtime/node/                    打包时生成，已加入 .gitignore
```

## 2. 环境

- Windows 10/11 x64
- Node.js 22+；也可使用一键包构建后生成的 `runtime\node\node.exe`
- .NET Framework 4 `csc.exe`（仅重新编译启动器时需要）
- 官方 Microsoft Store `OpenAI.Codex`

运行时没有 npm 依赖，使用 Node.js 内置模块。

## 3. 运行测试

在项目根目录：

```powershell
$tests = Get-ChildItem .\plugins\codex-dashboard\test -Filter *.test.mjs |
  ForEach-Object FullName
node --test @tests
```

JavaScript 语法检查：

```powershell
node --check .\plugins\codex-dashboard\runtime\server.mjs
node --check .\plugins\codex-dashboard\runtime\codex.mjs
node --check .\plugins\codex-dashboard\runtime\ui.mjs
```

PowerShell 语法检查：

```powershell
$errors = $null
$tokens = $null
[void][System.Management.Automation.Language.Parser]::ParseFile(
  (Resolve-Path .\manage.ps1),
  [ref]$tokens,
  [ref]$errors
)
$errors
```

## 4. 编译原生启动器

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\launcher\build-launcher.ps1
```

生成：

```text
CodexDashboardLauncher.exe
```

启动器职责：

1. 以当前用户前台权限启动隐藏的 `manage.ps1 Launch`。
2. 查找命令行中包含 `CodexUsageDashboard\codex-profile` 且具有主窗口句柄的 `ChatGPT.exe`。
3. 对后台驻留实例使用同 profile 再激活，让官方 Codex 重新显示窗口。
4. 通过 Win32 窗口 API 将独立 Codex 切到前台；冷启动时最多等待约 45 秒。

## 5. 开发模式

只启动本地报告（不注入 Codex）：

```powershell
node .\plugins\codex-dashboard\runtime\server.mjs serve --port 46129 --panel-only --no-launch
```

服务会输出随机地址。也可使用临时数据目录避免影响正式状态：

```powershell
$env:CODEX_DASHBOARD_DATA = "D:\temp\dashboard-dev"
node .\plugins\codex-dashboard\runtime\server.mjs serve --port 0 --panel-only --no-launch
```

连接指定已有 CDP 端口进行开发：

```powershell
$env:CODEX_DASHBOARD_DATA = "D:\temp\dashboard-dev"
node .\plugins\codex-dashboard\runtime\server.mjs serve `
  --port 0 --cdp-port 9336 --no-launch
```

## 6. 安装与刷新本地插件

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Install
```

随后重启服务：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Stop
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
```

查看：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

## 7. 启动与连接流程

1. `server.mjs` 启动本地 HTTP/SSE 服务，生成随机 token。
2. `CodexConnector` 读取或扫描 `9336..9351`。
3. 未发现 Codex 时，通过 `launch-codex.ps1` 校验 `OpenAI.Codex` Store 包并启动：

```text
ChatGPT.exe --remote-debugging-address=127.0.0.1
  --remote-debugging-port=<port>
  --user-data-dir=<LOCALAPPDATA>\CodexUsageDashboard\codex-profile
```

4. 若 CDP 已存在但窗口被关闭并驻留后台，再次调用同一 profile 的启动流程，让官方 Codex 重新创建主窗口。
5. `codex.mjs` 只接受 `app://-/index.html` 页面和 `ws://127.0.0.1:<port>/devtools/page/<id>`。
6. `ui.mjs` 同时挂载：
   - 左侧导航入口；
   - 输入区快捷指标；
   - 点击入口后在主内容区打开的完整报告。
7. 服务器每 2.5 秒或在日志变化时推送最新统计；25 秒没有更新时渲染器自动移除界面。

## 8. 数据与测试

- `metrics.mjs` 解析 `session_meta`、`turn_context`、`event_msg`、`token_usage_record`。
- 同一响应的重复记录会按 `response_id` 或轮次去重。
- 历史按 UTC+8 切分；配额取每个账户样本的最新快照。
- `test/metrics.test.mjs` 覆盖去重、子代理、上下文、配额和历史。
- `test/live.test.mjs` 覆盖 SSE 实时刷新。
- `test/startup.test.mjs` 覆盖自动等待与浏览器报告启动。
- `test/update.test.mjs` 覆盖 Codex/插件版本刷新退避。
- `test/codex.test.mjs` 覆盖 CDP 目标校验。
- `test/composer.test.mjs` 覆盖侧栏挂载点识别。

## 9. 版本更新

更新插件版本时同步修改：

- `plugins/codex-dashboard/.codex-plugin/plugin.json` 的 `version`
- 对应文档和 CHANGELOG（如新增）

服务检测到 Codex 版本变化或本地插件目录更新后，会通过 `update.mjs` 与 `manage.ps1 Refresh` 重新安装并重载。

## 10. 打包发布

生成包含项目全部源码、预编译启动器、文档及 Node.js 22.24.0 Windows x64 便携运行时的一键安装包：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-release.ps1
```

脚本会：

1. 从 Node.js 官方下载 `node-v22.24.0-win-x64.zip` 并校验 SHA-256。
2. 将 `node.exe` 与 Node.js `LICENSE` 放入 `runtime\node`。
3. 复制完整项目、文档和预编译启动器。
4. 生成：
   - `dist\Codex-Dashboard-Studio-1.0.0-win-x64.zip`
   - `dist\SHA256SUMS.txt`

上传 GitHub Release：

```powershell
gh release create v1.0.0 `
  .\dist\Codex-Dashboard-Studio-1.0.0-win-x64.zip `
  .\dist\SHA256SUMS.txt `
  --title "Codex Dashboard Studio v1.0.0" `
  --notes-file .\docs\release-notes-v1.0.0.md
```

发布前确认：

- 10 项 Node 测试全部通过。
- `CodexDashboardLauncher.exe` 可由 `launcher/build-launcher.ps1` 重新生成。
- 一键包从独立空目录解压后，在系统 `PATH` 中没有 Node.js 的情况下仍可运行 `install.cmd`。
- 安装器不会引用旧版 0.1.7 ZIP 或 Dream Skin 运行时。
