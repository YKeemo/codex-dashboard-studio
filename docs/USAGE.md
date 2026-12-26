# Codex Dashboard Studio 使用说明

## 1. 启动

### 推荐方式

双击桌面或开始菜单中的 **Codex**。

启动器会：

- 尚无独立 Codex：启动 Dashboard 服务和新 Codex 窗口。
- 已有独立 Codex：恢复并切换到前台。
- Codex 窗口已关闭但进程驻留后台：重新唤起同一独立 profile 的窗口。

### 命令行方式

在项目根目录运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Launch
```

## 2. Codex 内的界面

### 2.1 左侧导航入口

左侧栏显示 **Codex 用量仪表盘**，右侧摘要显示当前上下文占用百分比。

点击后，Codex 主内容区打开完整宽幅报告，侧栏保留，方便切换会话。入口再次点击、按 `Esc` 或点击“返回会话”都会关闭报告并回到聊天。

### 2.2 主内容区完整报告

完整报告从上到下包含：

1. **五个汇总指标卡**
   - 速度：会话加权速度。
   - 缓存：缓存输入比例。
   - 上下文：当前上下文占用。
   - 用量：当前会话总 Token。
   - 配额：Codex 账户主要窗口剩余比例。

   点击任一指标卡会滚动到对应详细区块。

2. **账户历史柱形图**
   - 今天、本周、本月三个数据柱。
   - 柱高按三者中的最大值归一化。
   - 上方显示精确 Token 数。
   - 统计时区为 UTC+8，周一为每周起点。

3. **按模型统计柱形图**
   - 每个模型一根数据柱。
   - 柱高按当前模型列表中的最大值归一化。
   - 显示模型名称与精确 Token 数。

4. **会话选择**
   - “当前或最近会话”：跟随 Codex 当前聊天。
   - 下拉框：选择历史线程。
   - “本地会话”列表：直接点击任一行切换。

5. **速度**
   - 会话加权速度。
   - 最近一次响应速度。
   - 模型区间耗时。
   - 最近一轮工具耗时。
   - 首 Token 延迟。
   - 模型耗时包含请求等待时间。

6. **缓存**
   - 缓存比例与进度条。
   - 缓存输入 Token。
   - 总输入 Token。
   - 存在子代理时显示子代理缓存与输入。

7. **上下文**
   - 百分比与进度条。
   - 已用 / 上下文窗口上限。
   - 最近一次采样时间。

8. **用量**
   - 总计。
   - 输入。
   - 输出。
   - 当前会话。
   - 子代理与委派用量。
   - 账户历史数字：今天、本周、本月。
   - 按模型统计数字。

9. **配额**
   - 5 小时窗口与 7 天窗口。
   - 剩余比例、进度条、重置时间、采样时间。
   - 样本过期时显示“等待新采样”。

10. **本地会话**
    - 显示近期会话的模型、最后活动时间和线程 ID 后六位。
    - 点击后切换上方全部统计。

### 2.3 输入框上方快捷指标

输入框上方保留四个紧凑指标：

- 速度
- 缓存
- 上下文
- 用量

操作方式：

- **悬停**：显示当前指标的详细浮层。
- **单击**：固定详细浮层。
- **Esc**：关闭浮层。
- **点击面板外部**：关闭固定浮层。

完整报告打开时，快捷条被主内容区覆盖；返回会话后恢复显示。

### 2.4 浏览器完整报告

完整报告右上角有 **打开完整面板**：

- 在新浏览器标签页打开同一个本地 Dashboard 服务。
- 内容与主内容区一致，包含柱形图、完整统计与本地会话列表。
- 顶部五个指标同样可点击滚动到对应区块。

每次服务重启都会生成新的随机路径。旧标签页会失效，重新点击“打开完整面板”即可。

## 3. 切换语言

完整报告底部提供：

- English
- 简体中文
- 繁體中文

语言偏好保存在本地，侧栏、主内容区和输入区摘要共享同一偏好。

## 4. 管理命令

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 <Action>
```

| Action | 说明 |
| --- | --- |
| `Open` | 启动服务并打开浏览器完整报告 |
| `Start` | 启动服务并确保独立 Codex 运行 |
| `Launch` | 启动或恢复独立 Codex 窗口 |
| `Open -PanelOnly` | 仅启动浏览器报告 |
| `Status` | 查看状态 JSON |
| `Stop` | 停止服务并移除界面注入 |
| `EnableAutoStart` | 开启登录自启动 |
| `DisableAutoStart` | 关闭登录自启动 |
| `Install` | 注册插件和本地市场并准备快捷方式 |
| `Uninstall` | 移除插件、市场、自启动和由安装器创建的快捷方式 |

## 5. 状态诊断

运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage.ps1 Status
```

常用字段：

- `running`：Dashboard 服务是否运行。
- `sessions`：索引到的本地会话文件数。
- `mounted` / `sidebarMounted` / `composerMounted`：界面挂载情况。
- `compatibility.state`：`verified` 表示布局与点击命中均验证通过。
- `launcher.state`：`idle` / `starting` / `ready` / `failed`。
- `launcher.port`：独立 Codex 的 loopback CDP 端口。
- `launcher.profilePath`：独立 Codex profile 路径。
- `attachError`：最近一次注入错误。

## 6. 数据口径

- **速度**：由输出 Token 与本地日志时间估算。部分旧日志缺少时间信息。
- **缓存**：`cached_input_tokens / input_tokens`。
- **上下文**：最近一次 `token_count` 事件中的 `last_token_usage` 与 `model_context_window`。
- **用量**：输入、输出、推理与总计；支持日志可关联的子代理会话。
- **历史**：UTC+8 日 / 周 / 月，周从周一开始，并对重复记录和响应去重。
- **配额**：Codex 最近写入的 `rate_limits` 样本。API Key、中转账户或无配额事件时可能显示“暂无本地数据”。
- **本地会话**：来自 `%USERPROFILE%\.codex\sessions` 与 `archived_sessions`。

## 7. 隐私

- 所有处理都在本机完成。
- 服务只监听 `127.0.0.1`。
- 不读取或显示 API Key / Base URL。
- 不修改官方 Codex 安装目录。
- CDP 端口仅绑定 loopback，但没有额外认证；不需要时请运行 `Stop` 并关闭独立 Codex。
