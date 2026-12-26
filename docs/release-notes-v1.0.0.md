# Codex Dashboard Studio v1.0.0

首个完整发行版。提供 Windows x64 一键安装包，内含完整项目源码、预编译启动器、文档以及 Node.js 22.24.0 便携运行时，无需另行安装 Node.js。

## Release 资产

- `Codex-Dashboard-Studio-1.0.0-win-x64.zip`
  - 完整项目与依赖
  - Node.js 22.24.0 Windows x64 运行时
  - `CodexDashboardLauncher.exe`
  - 安装器、管理脚本、文档和测试
- `SHA256SUMS.txt`
  - 安装包 SHA-256 校验值

## 一键安装

1. 下载 ZIP 与 `SHA256SUMS.txt`。
2. 可选校验：

   ```powershell
   Get-FileHash .\Codex-Dashboard-Studio-1.0.0-win-x64.zip -Algorithm SHA256
   Get-Content .\SHA256SUMS.txt
   ```

3. 完整解压 ZIP 到长期保留的目录。
4. 双击解压目录中的 `install.cmd`。
5. 按提示决定是否开启 Windows 登录自启动。
6. 安装完成后点击桌面或开始菜单的 **Codex**。

## 主要功能

- 从左侧导航入口打开主内容区完整数据报告。
- 首屏展示五个汇总指标、今天/本周/本月柱形图和按模型统计柱形图。
- 详细展示速度、缓存、上下文、用量、配额和近期本地会话。
- 支持线程下拉切换与本地会话列表点击切换。
- 输入框上方保留四个快捷指标及悬浮详情。
- 浏览器完整报告与 Codex 内完整报告使用同一套数据视图。
- 独立 Codex profile 与 loopback CDP 启动流程，不依赖 Dream Skin。
- 原生 `Codex` 桌面和开始菜单快捷方式，可恢复后台驻留窗口并切到前台。
- 支持简体中文、繁體中文与 English。

## 系统要求

- Windows 10/11 x64
- Microsoft Store 官方 `OpenAI.Codex`
- 一键包无需额外安装 Node.js；从源码安装时需要 Node.js 22+
- Windows PowerShell 5.1

## 说明

- Dashboard 服务只监听 `127.0.0.1`，浏览器随机访问地址会在每次服务重启后变化。
- 请关闭旧浏览器标签，从完整报告右上角重新点击“打开完整面板”。
- 独立 Codex 使用 `%LOCALAPPDATA%\CodexUsageDashboard\codex-profile`，不会修改官方 Codex 安装文件。
- 完整安装与故障排除见 `docs/INSTALL.md`，使用方法见 `docs/USAGE.md`。

## 项目来源与致谢

Codex Dashboard Studio 来源于 [Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard)。特别感谢原作者 [@Nobody0803102](https://github.com/Nobody0803102) 及贡献者的开源工作。
