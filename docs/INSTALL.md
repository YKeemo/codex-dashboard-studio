# Codex Dashboard Studio 安装与部署指南

本文面向首次安装、升级、排障和卸载 Codex Dashboard Studio 的 Windows 用户。

## 0. 项目来源与致谢

Codex Dashboard Studio 来源于原始项目 [Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard)，基于原项目的统计逻辑与基础实现扩展而来。感谢原作者 [@Nobody0803102](https://github.com/Nobody0803102) 及所有贡献者的开源工作。

## 1. 工作原理

Codex Dashboard Studio 由四部分组成：

1. **Codex 插件**：`plugins\codex-dashboard`，向 Codex 提供本地插件入口和 `$codex-usage-dashboard` 技能。
2. **Node.js 本地服务**：读取 `%USERPROFILE%\.codex` 下的本地会话日志，生成指标并通过 loopback CDP 注入界面。
3. **独立 Codex 会话**：启动器使用 `%LOCALAPPDATA%\CodexUsageDashboard\codex-profile` 作为独立 `--user-data-dir`，并监听 `127.0.0.1` 的 `9336` 起始端口。它不修改官方 Codex 安装目录。
4. **原生 Windows 启动器**：`CodexDashboardLauncher.exe` 负责启动管理脚本、恢复后台驻留的 Codex 窗口并切到前台。

Dream Skin 不是依赖。若本机安装了 Dream Skin，Dashboard 仍会沿用 Codex 的颜色和可用主题变量，但启动、连接、注入均不读取 Dream Skin 状态文件。

## 2. 安装前检查

### 2.1 系统与 Codex

- Windows 10 或 Windows 11 x64。
- 已从 Microsoft Store 安装官方 `OpenAI.Codex`。
- 已至少启动并登录一次官方 Codex。

可检查：

```powershell
Get-AppxPackage -Name OpenAI.Codex |
  Sort-Object { [version]$_.Version } -Descending |
  Select-Object -First 1 Name, Version, InstallLocation
```

### 2.2 Node.js

- 使用 Releases 提供的一键安装包时，包内已包含 Node.js 22.24.0，无需单独安装。
- 从源码安装时，要求 `PATH` 中存在 Node.js 22 或更新版本：

```powershell
node --version
```

源码方式如果提示找不到 `node`，请从 <https://nodejs.org/> 安装 LTS 版本 22 或更高版本，重新打开 PowerShell 后再继续。

### 2.3 PowerShell

安装脚本使用 Windows PowerShell 5.1。脚本运行时通过 `-ExecutionPolicy Bypass` 仅对本次进程放行，不修改系统或用户的永久执行策略。

## 3. 获取项目

### 方式 A：Releases 一键安装包（推荐）

一键包包含完整项目、`CodexDashboardLauncher.exe`、文档和 Windows x64 版 Node.js 22.24.0 运行时，不要求系统已安装 Node.js。

1. 打开 <https://github.com/YKeemo/codex-dashboard-studio/releases/latest>。
2. 下载：
   - `Codex-Dashboard-Studio-1.0.0-win-x64.zip`
   - `SHA256SUMS.txt`
3. 校验下载：

   ```powershell
   $zip = ".\Codex-Dashboard-Studio-1.0.0-win-x64.zip"
   Get-FileHash $zip -Algorithm SHA256
   Get-Content .\SHA256SUMS.txt
   ```

   两个 SHA-256 值应一致（不区分大小写）。

4. 右键 ZIP 选择“全部解压缩”，移动到长期保留目录，例如 `D:\Apps\Codex-Dashboard-Studio-1.0.0`。
5. 双击解压目录中的 `install.cmd`，按第 4 节完成安装。

发布包目录中会包含：

```text
runtime\node\node.exe    内置 Node.js 22.24.0
runtime\node\LICENSE     Node.js 许可证
CodexDashboardLauncher.exe
install.cmd / install.ps1
manage.ps1
plugins\ / docs\ / launcher\
```

### 方式 B：从 GitHub 源码下载

1. 打开 <https://github.com/YKeemo/codex-dashboard-studio>。
2. 点击绿色 **Code → Download ZIP**。
3. 右键 ZIP，选择“全部解压缩”。

### 方式 C：使用 Git

```powershell
git clone https://github.com/YKeemo/codex-dashboard-studio.git
cd codex-dashboard-studio
```

无论哪种方式，都把完整目录放在长期保留的位置，例如：

```text
D:\Apps\codex-dashboard-studio
```

不要只复制单个脚本；`plugins`、`launcher`、`.agents`、`docs` 和根目录文件需要保持相对位置。

## 4. 自动安装

### 4.1 双击安装

在项目根目录双击 **`install.cmd`**。

安装器会依次：

1. 检查官方 Codex CLI / Store 包。
2. 检查 Node.js：一键包直接使用内置 `runtime\node\node.exe`；源码方式检查系统 `PATH` 中是否有 Node.js 22+。
3. 询问是否开启 Windows 登录自启动：
   - 输入 `Y` 或 `yes`：启用。
   - 输入 `N`、其他内容或直接回车：暂不启用。
4. 按需重新编译 `CodexDashboardLauncher.exe`。
5. 将项目目录注册为本地 Codex 插件市场并安装 `codex-dashboard`。
6. 在桌面和开始菜单创建名为 **Codex** 的快捷方式，指向原生启动器。
7. 启动 Dashboard 服务与独立 Codex。
8. 打开浏览器完整报告。

### 4.2 安装结果

安装完成后应看到：

- 桌面 **Codex** 快捷方式。
- 开始菜单“所有应用”和搜索中的 **Codex**。
- `CodexDashboardLauncher.exe` 位于项目根目录。
- `%LOCALAPPDATA%\CodexUsageDashboard` 保存运行状态。
- Codex 左侧导航栏出现 **Codex 用量仪表盘** 入口。
- 输入框上方出现四个快捷指标。

开始菜单可能由 Windows 后台刷新，通常数秒内出现；若没有立即出现，可重新打开开始菜单，或在任务管理器中重启“Windows 资源管理器”。

## 5. 手动分步安装

如果不想运行 `install.cmd`，可在项目根目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Install
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Open
```

开启或关闭自启动：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 EnableAutoStart
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 DisableAutoStart
```

## 6. 验证安装

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

关键字段：

| 字段 | 正常值 | 含义 |
| --- | --- | --- |
| `running` | `true` | 本地 Dashboard 服务正在运行 |
| `mounted` | `true` | 侧栏和输入区两个挂载点都验证成功 |
| `sidebarMounted` | `true` | 左侧导航入口已挂载 |
| `composerMounted` | `true` | 输入框上方快捷条已挂载 |
| `compatibility.state` | `verified` | 布局识别和点击命中检查通过 |
| `launcher.state` | `ready` | 独立 Codex 入口已连接 |
| `launcher.port` | 通常 `9336` | 独立 Codex 的 loopback CDP 端口 |
| `attachError` | `null` | 没有注入异常 |

若正在浏览的会话同时被另一个 Codex 窗口占用，Codex 会显示“已在另一个应用中打开”，此时输入区不会出现，状态可能是 `waiting-for-composer`。关闭重复窗口后重新点击 **Codex** 快捷方式即可。

## 7. 快捷方式行为

桌面和开始菜单的 **Codex** 快捷方式都指向 `CodexDashboardLauncher.exe`：

- 独立 Codex 未运行时：启动服务与新窗口。
- 独立 Codex 已在可见状态：把现有窗口带到前台。
- 独立 Codex 已关闭窗口但仍在后台驻留：重新唤起同一个独立 profile 的窗口并切到前台。
- Dashboard 服务未运行时：先恢复服务再打开 Codex。

首次点击后冷启动可能需要几秒；启动器最多等待约 45 秒让新窗口出现。

## 8. 数据与目录

| 路径 | 内容 |
| --- | --- |
| 项目根目录 | 脚本、源码、启动器、文档 |
| `%USERPROFILE%\.codex\plugins\cache\local-codex-dashboard\codex-dashboard\<version>` | Codex 安装后的插件缓存 |
| `%LOCALAPPDATA%\CodexUsageDashboard` | Dashboard 运行状态与独立 profile |
| `%LOCALAPPDATA%\CodexUsageDashboard\dashboard.json` | 本次运行的随机浏览器地址，权限仅当前用户 |
| `%LOCALAPPDATA%\CodexUsageDashboard\codex-cdp.json` | 独立 Codex 的端口、PID、profile 与版本 |
| `%LOCALAPPDATA%\CodexUsageDashboard\codex-profile` | 独立 Codex 浏览器 profile |
| `%LOCALAPPDATA%\CodexUsageDashboard\launcher.log` | 原生启动器发生错误时的日志 |
| `%LOCALAPPDATA%\CodexUsageDashboard\codex-shortcut.ico` | 安装器从官方 Codex 提取的快捷方式图标 |

不要公开 `dashboard.json` 中的地址，它包含本次服务随机访问路径。

## 9. 升级

1. 停止服务并暂停自启动：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 DisableAutoStart
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Stop
```

2. 用新版本文件覆盖项目目录，或执行 `git pull`。
3. 重新运行：

```powershell
.\install.cmd
```

升级不会删除 `%LOCALAPPDATA%\CodexUsageDashboard` 下的独立 profile 和历史状态。若不打算继续自启动，安装时选择 `N`。

## 10. 卸载

在项目根目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Uninstall
```

卸载会：

- 取消登录自启动计划任务。
- 停止 Dashboard 服务。
- 移除 Codex 插件和本地市场登记。
- 移除由本安装器创建且仍指向当前 `CodexDashboardLauncher.exe` 的桌面/开始菜单 **Codex** 快捷方式。

卸载不会删除用户数据目录。确认不再需要后可手动删除：

```powershell
Remove-Item -LiteralPath "$env:LOCALAPPDATA\CodexUsageDashboard" -Recurse -Force
```

之后可删除项目目录。

## 11. 常见问题

### 11.1 提示找不到 Codex

确认 Microsoft Store 已安装 `OpenAI.Codex` 并至少打开一次。然后重新运行 `install.cmd`。

### 11.2 提示需要 Node.js 22+

- 使用一键包：确认压缩包完整解压，且存在 `runtime\node\node.exe`；不要只复制 `install.cmd`。
- 使用源码：运行 `node --version`，安装或升级 Node.js 22+ 后重新打开终端并运行安装器。

### 11.3 点击 Codex 没反应或看起来没启动

1. 等待几秒，冷启动独立 Codex 可能需要较长时间。
2. 查看是否存在残留启动器或错误日志：

```powershell
Get-Process CodexDashboardLauncher -ErrorAction SilentlyContinue
Get-Content "$env:LOCALAPPDATA\CodexUsageDashboard\launcher.log" -ErrorAction SilentlyContinue
```

3. 手动执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

### 11.4 开始菜单搜不到 Codex

- 确认桌面和开始菜单快捷方式目标是 `CodexDashboardLauncher.exe`。
- 重新运行 `install.cmd` 可重建快捷方式。
- 重启 Windows 资源管理器或重新登录 Windows，让开始菜单重建索引。

### 11.5 浏览器完整面板空白或旧标签失效

- 每轮 Dashboard 服务都会生成新的随机地址；服务重启后旧标签页必然失效。
- 关闭旧标签，回到 Codex 完整报告右上角，再次点击“打开完整面板”。
- 若仍空白，检查页面脚本错误：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Open
```

### 11.6 状态显示 `waiting-for-codex`

- 说明服务尚未发现独立 Codex。
- 执行 `manage.ps1 Launch`。
- 若 `launcher.state` 为 `failed`，查看 `launcher.error` 以及进程参数中是否存在 `CodexUsageDashboard\codex-profile`。

### 11.7 状态显示 `attachError`

- `Codex renderer rejected...`：Codex 页面结构发生变化或注入脚本发生异常。运行测试并查看 `docs\DEVELOPMENT.md`。
- `Codex did not expose...`：独立 Codex 未在超时时间内建立 CDP 端口。关闭旧 Codex 进程后重新点击快捷方式。
- `No free Codex CDP port was found`：`9336` 到 `9351` 均被占用。关闭占用端口的测试进程或设置环境变量 `CODEX_DASHBOARD_CDP_PORT` 到其他可用端口后重启服务。

### 11.8 重复会话提示“请先在那边关闭会话”

同一个 Codex 会话不能同时在两个窗口中继续。关闭旧窗口后，在独立 Codex 中切换到其他会话或新聊天即可；也可直接关闭旧窗口再点击 **Codex** 快捷方式。

### 11.9 重置独立 Codex profile

先停止 Dashboard，关闭独立 profile 的 Codex 进程，再重命名或删除 profile：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Stop
Rename-Item "$env:LOCALAPPDATA\CodexUsageDashboard\codex-profile" "codex-profile.backup"
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
```

首次重新打开可能需要重新选择模型或登录状态，但不会修改普通 Codex profile。

## 12. 安全与隐私

- 服务只监听 `127.0.0.1`，不监听局域网或公网地址。
- 浏览器访问路径使用随机 48 位十六进制 token。
- 不修改官方 Codex 的 WindowsApps 文件、签名或 `app.asar`。
- 不读取或写入 API Key、Base URL、模型供应商配置。
- CDP 调试端口没有身份认证；仅对本机使用。不需要时运行 `manage.ps1 Stop` 关闭 Dashboard，并关闭独立 Codex 窗口/进程。
