---
name: codex-usage-dashboard
description: Open, launch, or check the standalone Codex Dashboard for token usage, context occupancy, cache hits, speed and account quotas from the left navigation and above the composer.
---

On Windows, locate `manage.ps1` in the plugin root (two directories up from this file's directory). Run that exact local script with PowerShell. Use `Launch` to start Codex through the Dashboard's own loopback CDP profile, `Start` to start the service and ensure Codex is running, `Open` to show the browser panel, `Status` to diagnose it, and `Stop` to disable it. Use `Open -PanelOnly` if the user requests only the browser panel and the dashboard is stopped.

When asked only how it works, describe the features without starting it. Dream Skin is optional and is not required for launching or attaching. If either embedded panel cannot attach, report `Status`, including `composerMounted`, `sidebarMounted`, `launcher`, and `attachError`. The browser address is private to the running local dashboard and should not be pasted into chat.
