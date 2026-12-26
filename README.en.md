# Codex Dashboard Studio

[简体中文](README.md) | English

A standalone local usage dashboard and launcher for Windows Codex Desktop. It opens a complete report with charts in the main Codex area from a left-navigation entry, keeps compact metrics above the composer, and launches or restores its own Codex window without requiring Dream Skin.

## Origin and acknowledgements

**Codex Dashboard Studio** is derived from the original project [Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard). The original interface design, metric definitions and foundational implementation were created by [@Nobody0803102](https://github.com/Nobody0803102) and contributors.

Special thanks to the original author for publishing this work as open source. This repository adds a standalone launcher, full main-area report, column charts, native shortcuts, a new installer and complete documentation.

## Highlights

- Full-width report with five summary metrics, today/week/month and per-model column charts, speed, cache, context, usage, quota and recent local sessions.
- Clickable metric cards, thread selection, session list, Chinese/Traditional Chinese/English interface.
- Compact four-metric strip above the composer.
- Browser report using the same complete view.
- Dedicated Codex profile and loopback CDP launcher; no changes to the official Codex installation, API credentials or model providers.
- Native `Codex` desktop and Start Menu shortcut.

## Requirements

- Windows 10/11 x64
- Official `OpenAI.Codex` from Microsoft Store, launched at least once
- Node.js 22 or newer on `PATH`
- Windows PowerShell 5.1

## Quick start

1. Download the repository ZIP from [YKeemo/codex-dashboard-studio](https://github.com/YKeemo/codex-dashboard-studio) or clone it:

   ```powershell
   git clone https://github.com/YKeemo/codex-dashboard-studio.git
   ```
2. Extract it to a permanent directory such as `D:\Apps\codex-dashboard-studio`.
3. Double-click `install.cmd`.
4. Optionally enable sign-in auto-start.
5. Click the new desktop or Start Menu **Codex** shortcut, then select **Codex 用量仪表盘** in the left sidebar.

Check installation:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

See [docs/INSTALL.md](docs/INSTALL.md), [docs/USAGE.md](docs/USAGE.md), and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the complete documentation (currently in Chinese).

## Management commands

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Open
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Stop
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Uninstall
```

## Credits

Derived from [Nobody0803102/codex-dashboard](https://github.com/Nobody0803102/codex-dashboard), with inspiration from [Antigrative Dashboard](https://github.com/YOU-SHOULD-KNOW-ME/antigrative-dashboard).
