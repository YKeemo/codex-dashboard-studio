# Codex Dashboard Studio

面向 Windows Codex Desktop 的本地用量仪表盘与独立启动器。它从 Codex 左侧导航栏打开主内容区完整报告，在输入框上方保留快捷指标，并可直接启动和重新唤起带 Dashboard 的独立 Codex，无需依赖 Dream Skin。

## 项目来源与致谢

本项目 **Codex Dashboard Studio** 来源于原始项目 [Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard)。原始项目的界面设计、统计口径与基础实现由原作者 [@Nobody0803102](https://github.com/Nobody0803102) 及贡献者完成。

特别感谢原作者的开源工作。本仓库在其基础上增加了独立启动器、主内容区完整报告、柱形图、原生快捷方式、新版安装器及完整文档。

## 功能

- **左侧导航入口**：在 Codex 侧栏显示“Codex 用量仪表盘”。
- **主内容区完整报告**：点击入口后在右侧主内容区打开宽幅数据页，可通过“返回会话”、Esc 或再次点击入口退出。
- **可视化概览**：
  - 顶部五个汇总指标：速度、缓存、上下文、用量、配额。
  - 今天 / 本周 / 本月用量柱形图。
  - 按模型统计用量柱形图。
  - 缓存、上下文和配额的进度图。
- **完整详细数据**：
  - 速度：会话加权速度、最近响应、模型耗时、最近一轮工具耗时、首 Token 延迟。
  - 缓存：缓存比例、缓存输入、总输入、子代理缓存。
  - 上下文：占用比例、已用 / 上限、采样时间。
  - 用量：总计、输入、输出、当前会话、子代理、账户历史、模型明细。
  - 配额：5 小时 / 7 天窗口的剩余比例、重置时间与采样状态。
  - 近期本地会话列表：可点击切换并查看对应线程数据。
- **输入框快捷指标**：输入框上方保留速度、缓存、上下文、用量四个指标；悬停查看、点击固定、Esc 关闭。
- **浏览器完整报告**：点击完整面板右上角“打开完整面板”可在浏览器中查看同一套完整报告。
- **独立启动**：使用插件自己的 profile 和 loopback CDP 端口启动官方 Codex；可恢复后台驻留实例并切到前台。
- **多语言**：English、简体中文、繁體中文。
- **本地隐私**：只读取本机 Codex 会话日志；服务只监听 `127.0.0.1`，不修改 API Key、Base URL、模型供应商或官方 Codex 安装文件。

## 系统要求

| 项目 | 要求 |
| --- | --- |
| 系统 | Windows 10 或 Windows 11，x64 |
| Codex | 从 Microsoft Store 安装官方 `OpenAI.Codex`，并至少成功打开一次 |
| Node.js | Releases 一键安装包已内置 Node.js 22.24.0，无需单独安装；从源码安装时需要 Node.js 22 或更高版本 |
| PowerShell | Windows PowerShell 5.1 |
| 重新编译启动器（可选） | .NET Framework 4 自带的 `csc.exe`；仓库同时附带预编译的 `CodexDashboardLauncher.exe` |

不需要安装 Codex Dream Skin。

## 一键安装（推荐）

1. 打开 [Releases](https://github.com/YKeemo/codex-dashboard-studio/releases/latest)。
2. 下载：
   - `Codex-Dashboard-Studio-1.0.0-win-x64.zip`
   - `SHA256SUMS.txt`（用于校验下载完整性）
3. 可选校验 ZIP 的 SHA-256：

   ```powershell
   Get-FileHash .\Codex-Dashboard-Studio-1.0.0-win-x64.zip -Algorithm SHA256
   Get-Content .\SHA256SUMS.txt
   ```

   两个哈希值应一致（不区分大小写）。

4. 右键 ZIP 选择“全部解压缩”，把完整目录放到长期保留的位置，例如 `D:\Apps\Codex-Dashboard-Studio-1.0.0`。
5. 进入解压后的目录，双击 **`install.cmd`**。
6. 安装包已内置 Node.js 22.24.0、预编译启动器、完整插件源码和文档，无需另外安装 Node.js。
7. 安装器会创建桌面和开始菜单的 **Codex** 快捷方式，并启动 Dashboard 服务、独立 Codex 和浏览器完整报告。

安装完成后点击桌面或开始菜单中的 **Codex** 即可。

## 从源码安装

1. 从 https://github.com/YKeemo/codex-dashboard-studio 点击 **Code → Download ZIP**，或克隆仓库：

   ```powershell
   git clone https://github.com/YKeemo/codex-dashboard-studio.git
   ```
2. 完整解压到长期保留的位置，例如 `D:\Apps\codex-dashboard-studio`。
3. 双击根目录中的 **`install.cmd`**。
4. 安装器会检查官方 Codex 与 Node.js，注册插件，准备原生启动器，并创建桌面和开始菜单的 **Codex** 快捷方式。
5. 询问是否随 Windows 登录启动时，输入 `Y` 开启或输入 `N` 跳过。
6. 安装完成后服务、独立 Codex 和浏览器完整报告会启动。之后直接点击桌面或开始菜单的 **Codex** 即可。

查看状态：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

建议看到：

```text
running: true
mounted: true
sidebarMounted: true
compatibility.state: verified
```

## 日常使用

### 在 Codex 中打开完整报告

1. 点击桌面或开始菜单中的 **Codex**。
2. 在 Codex 左侧栏点击 **Codex 用量仪表盘**。
3. 主内容区会打开完整宽幅报告，首屏显示五个汇总指标、今天 / 本周 / 本月柱形图和按模型统计柱形图。
4. 点击顶部指标卡可滚动到对应详细区块。
5. 使用“当前或最近会话”下拉框或“本地会话”列表切换统计数据。
6. 点击 **返回会话**、按 `Esc`，或再次点击侧栏入口即可返回。

### 输入框上方快捷指标

- 悬停任一指标可快速查看对应详情。
- 点击可固定详情面板。
- 按 `Esc` 或点击面板外部关闭。
- 输入框上方的四个指标在返回会话后继续显示。

### 在浏览器查看完整报告

点击完整报告右上角的 **打开完整面板**。浏览器会打开本次服务生成的私有随机地址。服务重启后随机地址会变化，旧标签页会失效；重新点击该链接即可打开当前有效地址。

## 命令

在项目根目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 <Action>
```

| Action | 作用 |
| --- | --- |
| `Open` | 启动服务并打开浏览器完整报告 |
| `Start` | 启动服务，确保独立 Codex 运行并挂载侧栏与输入区 |
| `Launch` | 启动独立 Codex；若已运行则恢复窗口并切到前台 |
| `Open -PanelOnly` | 只启动浏览器报告，不启动 Codex |
| `Status` | 查看服务、独立启动器、CDP、侧栏与输入区挂载状态 |
| `Stop` | 停止 Dashboard 服务并移除注入界面 |
| `EnableAutoStart` | 为当前 Windows 用户启用登录自启动 |
| `DisableAutoStart` | 取消登录自启动 |
| `Install` | 注册本地插件市场并安装插件，同时准备启动器和快捷方式 |
| `Uninstall` | 停止服务，移除插件、市场登记和由本安装器创建的 Codex 快捷方式 |

## 更新与卸载

更新前先停止服务和自启动：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 DisableAutoStart
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Stop
```

将新版本解压覆盖到原目录后重新运行 `install.cmd`。用户数据、主题设置、独立 Codex profile 和历史统计会保留。

卸载：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Uninstall
```

服务数据位于 `%LOCALAPPDATA%\CodexUsageDashboard`。如不再需要，可在卸载后手动删除该目录。

## 文档

- [完整安装与部署指南](docs/INSTALL.md)
- [详细使用方法](docs/USAGE.md)
- [开发、测试与打包](docs/DEVELOPMENT.md)
- [English overview](README.en.md)

## 项目结构

```text
codex-dashboard-studio/
├─ install.cmd                 双击安装入口
├─ install.ps1                 安装流程
├─ manage.ps1                  服务与插件管理
├─ CodexDashboardLauncher.exe  原生 Windows 启动器
├─ launcher/                   启动器 C# 源码与构建脚本
├─ plugins/codex-dashboard/    Codex 插件、运行时、测试与内置技能
├─ docs/                       安装、使用、开发文档
└─ .agents/                    本地插件市场登记
```

## 致谢

- 原项目：[Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard)
- 界面和数据口径参考：[Antigrative Dashboard](https://github.com/YOU-SHOULD-KNOW-ME/antigrative-dashboard)
- 可选主题兼容：[Codex Dream Skin](https://github.com/Fei-Away/Codex-Dream-Skin)
