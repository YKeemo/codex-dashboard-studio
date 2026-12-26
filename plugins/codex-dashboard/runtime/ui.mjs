export function dashboardUI(css, inline, findComposer) {
  const catalog = {
    en: ['Codex Dashboard', 'Speed', 'Cache', 'Context', 'Usage', 'Quota', 'Estimated throughput',
      'Weighted session', 'Latest response', 'Model elapsed', 'Last turn tools', 'First token', 'Cached input',
      'Input', 'Output', 'Total', 'Selected thread', 'Delegated', 'Today', 'This week', 'This month',
      'No local reading yet', '5 hours', '7 days', 'Remaining', 'Resets', 'Snapshot', 'Refresh pending',
      'Context window', 'Account history · UTC+8', 'Open full dashboard', 'Model breakdown',
      'Current or most recent thread', 'Local thread', 'Language', 'Model timing includes request latency.',
      'Usage is based on locally observed logs.', 'Waiting for Codex Dashboard', 'Generating', 'Details',
      'Dashboard offline. Reopen it from the launcher.', 'Sidebar dashboard', 'Open dashboard panel',
      'Close dashboard panel', 'Back to conversation'],
    'zh-CN': ['Codex 用量仪表盘', '速度', '缓存', '上下文', '用量', '配额', '估算吞吐量',
      '会话加权速度', '最近一次响应', '模型耗时', '最近一轮工具耗时', '首 Token 延迟', '缓存输入',
      '输入', '输出', '总计', '当前会话', '子代理', '今天', '本周', '本月',
      '暂无本地数据', '5 小时', '7 天', '剩余', '重置', '采样', '等待新采样',
      '上下文窗口', '账户历史 · UTC+8', '打开完整面板', '按模型统计',
      '当前或最近会话', '本地会话', '语言', '模型耗时包含请求延迟。',
      '用量来自本地可见的会话日志。', '等待 Codex Dashboard', '生成中', '详情',
      '面板已离线，请通过启动脚本重新打开。', '侧栏用量面板', '打开用量面板',
      '关闭用量面板', '返回会话'],
    'zh-TW': ['Codex 用量儀表板', '速度', '快取', '上下文', '用量', '配額', '估算吞吐量',
      '對話加權速度', '最近一次回應', '模型耗時', '最近一輪工具耗時', '首 Token 延遲', '快取輸入',
      '輸入', '輸出', '總計', '目前對話', '子代理', '今天', '本週', '本月',
      '暫無本機資料', '5 小時', '7 天', '剩餘', '重設', '採樣', '等待新採樣',
      '上下文視窗', '帳戶歷史 · UTC+8', '開啟完整面板', '依模型統計',
      '目前或最近對話', '本機對話', '語言', '模型耗時包含請求延遲。',
      '用量來自本機可見的對話記錄。', '等待 Codex Dashboard', '產生中', '詳細資料',
      '面板已離線，請透過啟動指令重新開啟。', '側欄用量面板', '開啟用量面板',
      '關閉用量面板', '返回對話'],
  }
  let locale
  try { locale = localStorage.getItem('codex-dashboard-language') } catch {}
  locale = Object.hasOwn(catalog, locale) ? locale
    : /^zh-(TW|HK|Hant)/i.test(navigator.language) ? 'zh-TW'
      : /^zh/i.test(navigator.language) ? 'zh-CN' : 'en'
  const t = index => catalog[locale][index]
  const renderers = new Set()
  function setLocale(next) {
    locale = next
    try { localStorage.setItem('codex-dashboard-language', locale) } catch {}
    for (const render of renderers) render()
  }

  const el = (tag, className, label) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (label != null) node.textContent = label
    return node
  }
  const nf = (value, max = 0) => value == null ? '—' :
    new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(value)
  const percent = value => value == null ? '—' : nf(value, 1) + '%'
  const speed = value => value == null ? '—' : nf(value, 1) + ' tok/s'
  const time = value => value == null ? '—' : nf(value / 1000, 2) + ' s'
  const date = value => value == null ? '—' : new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(value)
  const icons = ['↗', '◈', '◉', '▤', '◷']
  const tabLabels = [1, 2, 3, 4, 5]
  const keys = ['speed', 'cache', 'context', 'usage', 'quota']

  function createSidebarEntry(controls) {
    const host = el('div')
    host.id = 'codex-dashboard-sidebar-v1'
    const shadow = host.attachShadow({ mode: 'open' })
    const style = el('style', null, css)
    const shell = el('section', 'sidebar-embed')
    const toggle = el('button', 'sidebar-toggle sidebar-nav')
    const icon = el('span', 'sidebar-icon', icons[3])
    const title = el('span', 'sidebar-title', t(0))
    const summary = el('span', 'sidebar-summary')
    const chevron = el('span', 'sidebar-chevron', '›')
    toggle.type = 'button'
    toggle.setAttribute('aria-controls', 'codex-dashboard-fullpage-v1')
    toggle.setAttribute('aria-expanded', 'false')
    icon.setAttribute('aria-hidden', 'true')
    toggle.append(icon, title, summary, chevron)
    shell.append(toggle)
    shadow.append(style, shell)
    let snapshot
    let snapshotSignature
    let offline = false
    let pageURL
    let lease
    let expire = () => {}
    function render() {
      const s = snapshot
      title.textContent = t(0)
      summary.textContent = s ? (s.context ? t(3) + ' ' + percent(s.context.percent) : t(3) + ' —') : t(37)
      const active = Boolean(controls?.isOpen?.())
      toggle.setAttribute('aria-expanded', String(active))
      const action = active ? t(43) : t(42)
      toggle.setAttribute('aria-label', action)
      toggle.title = action
    }
    toggle.onclick = () => controls?.toggle?.()
    const api = {
      host,
      render,
      setExpire(handler) { expire = handler },
      update(data, url) {
        const signature = JSON.stringify(data)
        const changed = offline || signature !== snapshotSignature || pageURL !== url
        snapshot = data
        snapshotSignature = signature
        offline = false
        pageURL = url
        clearTimeout(lease)
        lease = setTimeout(() => expire(), 25_000)
        if (changed) render()
      },
      cleanup() {
        clearTimeout(lease)
        host.remove()
      },
      isSidebarInteractive() {
        if (!host.isConnected) return false
        const rect = toggle.getBoundingClientRect()
        if (!rect.width || !rect.height) return false
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        const hit = shadow.elementFromPoint(x, y)
        return document.elementFromPoint(x, y) === host && Boolean(hit && (hit === toggle || toggle.contains(hit)))
      },
      probe(mounts) {
        const theme = document.documentElement.dataset.dreamSkin ?? null
        host.toggleAttribute('data-codex-dashboard-theme', theme === 'active')
        host.dataset.codexDashboardAppearance = document.documentElement.dataset.theme ?? ''
        if (!mounts.sidebar) {
          host.remove()
          return { mounted: false, theme }
        }
        host.dataset.codexDashboardPlacement = 'sidebar'
        const { node } = mounts.sidebar
        const misplaced = !host.isConnected || host.parentElement !== node || node.children[1] !== host
        if (misplaced) {
          host.remove()
          node.insertBefore(host, node.firstElementChild?.nextElementSibling ?? null)
        }
        if (!api.isSidebarInteractive()) {
          host.remove()
          return { mounted: false, theme }
        }
        return { mounted: true, theme }
      },
    }
    render()
    return api
  }

  function createInstance(mode, controls = {}) {
    if (mode === 'sidebar') return createSidebarEntry(controls)
    const online = mode !== 'standalone'
    const composer = mode === 'composer'
    const sidebar = mode === 'sidebar'
    const fullpage = mode === 'fullpage'
    const host = el('div')
    host.id = composer ? 'codex-dashboard-widget-v1'
      : fullpage ? 'codex-dashboard-fullpage-v1' : 'codex-dashboard-standalone-v1'
    const shadow = host.attachShadow({ mode: 'open' })
    const style = el('style', null, css)
    const shell = el('section', composer ? 'inline' : fullpage ? 'fullpage' : 'standalone')
    const panel = el('div', fullpage ? 'panel fullpage-panel' : 'panel')
    panel.id = composer ? 'dashboard-details' : fullpage ? 'dashboard-fullpage-panel' : 'dashboard-details'
    panel.hidden = composer
    const topLayer = composer && typeof panel.showPopover === 'function'
    if (topLayer) panel.setAttribute('popover', 'manual')

    const bar = composer || mode === 'standalone' || fullpage ? el('div', 'bar') : null
    const toggle = sidebar ? el('button', 'sidebar-toggle') : null
    const sidebarSummary = sidebar ? el('span', 'sidebar-summary') : null
    const sidebarTitle = sidebar ? el('span', 'sidebar-title', t(0)) : null
    const sidebarIcon = sidebar ? el('span', 'sidebar-icon', icons[3]) : null
    shell.append(bar || panel)
    if (bar) shell.append(panel)
    shadow.append(style, shell)

    let snapshot
    let snapshotSignature
    let offline = false
    let pageURL
    let tab = 0
    let pinned = false
    let open = false
    let active = false
    let hideTimer
    let picked = ''
    let lease
    let mountMode = ''
    let mountRow
    let mountFooter
    let forceCompact = false
    let expire = () => {}
    let connectStream
    let connection
    const resize = composer ? new ResizeObserver(() => {
      shell.classList.toggle('compact', forceCompact || (mountFooter?.clientWidth ?? 0) < 565)
      position()
    }) : null
    const stripButtons = []
    const stripValues = []
    const tabs = []
    const heading = el('h2')
    const state = el('span', 'state')
    const link = el('a', 'link')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    const title = el('div', 'heading')
    title.append(heading, state, link)
    let backButton = null
    if (fullpage) {
      backButton = el('button', 'back-button', t(44))
      backButton.type = 'button'
      backButton.onclick = () => setOpen(false)
      title.prepend(backButton)
    }
    panel.append(title)
    const thread = el('select', 'select')
    if (!online || fullpage) {
      thread.onchange = () => {
        picked = thread.value
        if (fullpage) controls.onThreadChange?.(picked)
        else connectStream()
      }
      panel.append(thread)
    }

    const nav = el('div', 'tabs')
    nav.setAttribute('role', 'tablist')
    const body = el('div', 'content')
    body.id = 'dashboard-tab-content'
    body.setAttribute('role', 'tabpanel')
    panel.append(nav, body)
    if (!composer) nav.hidden = true
    const footer = el('div', 'foot')
    const languageLabel = el('span', 'language-label')
    languageLabel.id = 'dashboard-language-label'
    const languages = el('div', 'languages')
    languages.setAttribute('role', 'group')
    languages.setAttribute('aria-labelledby', languageLabel.id)
    const languageButtons = new Map()
    for (const [key, label] of [['en', 'English'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文']]) {
      const button = el('button', 'language-option', label)
      button.type = 'button'
      button.lang = key
      button.dataset.language = key
      button.onclick = () => {
        clearTimeout(hideTimer)
        if (composer) pinned = true
        setLocale(key)
      }
      languageButtons.set(key, button)
      languages.append(button)
    }
    footer.append(languageLabel, languages)
    panel.append(footer)

    function position() {
      if (fullpage) { positionFullpage(); return }
      if (!composer || panel.hidden || !host.isConnected) return
      const rect = bar.getBoundingClientRect()
      const h = panel.offsetHeight
      const width = panel.offsetWidth
      panel.style.left = Math.max(10, Math.min(rect.right - width, innerWidth - width - 10)) + 'px'
      panel.style.top = (rect.top >= h + 12 || innerHeight - rect.bottom < h + 12
        ? Math.max(10, rect.top - h - 8) : rect.bottom + 8) + 'px'
    }
    function positionFullpage() {
      if (!fullpage || !host.isConnected) return
      const sidebarNode = document.querySelector('#app-shell-sidebar')
      const rect = sidebarNode?.getBoundingClientRect()
      host.style.left = Math.max(0, Math.round(rect?.width ? rect.right : 0)) + 'px'
      host.style.top = Math.max(0, Math.round(rect?.height ? rect.top : 36)) + 'px'
      host.style.right = '0'
      host.style.bottom = '0'
    }
    function onFullpageKey(event) {
      if (!fullpage || !active || event.key !== 'Escape') return
      setOpen(false)
    }
    function setOpen(next) {
      if (!fullpage) return
      const wasActive = active
      active = Boolean(next)
      if (active) {
        if (!host.isConnected) document.body.append(host)
        host.dataset.codexDashboardPlacement = 'fullpage'
        host.dataset.codexDashboardAppearance = document.documentElement.dataset.theme ?? ''
        host.toggleAttribute('data-codex-dashboard-theme',
          (document.documentElement.dataset.dreamSkin ?? null) === 'active')
        positionFullpage()
        window.addEventListener('resize', positionFullpage)
        window.addEventListener('keydown', onFullpageKey)
        render()
        requestAnimationFrame(() => backButton?.focus())
      } else {
        window.removeEventListener('resize', positionFullpage)
        window.removeEventListener('keydown', onFullpageKey)
        host.remove()
        render()
        if (wasActive) {
          picked = ''
          thread.value = ''
          controls.onThreadChange?.('')
          controls.onClose?.()
        }
      }
      controls.onOpenChange?.(active)
    }
    function activate(index, pin = false) {
      clearTimeout(hideTimer)
      tab = index
      if (composer) {
        pinned = pin || pinned
        panel.hidden = false
        if (topLayer && !panel.matches(':popover-open')) panel.showPopover()
      }
      render()
    }
    function close() {
      if (!composer) return
      pinned = false
      if (topLayer && panel.matches(':popover-open')) panel.hidePopover()
      panel.hidden = true
      stripButtons.forEach(b => b.setAttribute('aria-expanded', 'false'))
    }
    function delayHide() {
      clearTimeout(hideTimer)
      if (composer && !pinned) hideTimer = setTimeout(close, 200)
    }
    for (let i = 0; i < keys.length; i++) {
      if ((composer && i < 4) || mode === 'standalone' || fullpage) {
        const button = el('button', 'metric')
        button.type = 'button'
        const icon = el('span', 'icon', icons[i])
        icon.setAttribute('aria-hidden', 'true')
        const value = el('span', 'value')
        button.append(icon, value)
        button.onclick = () => {
          if (!composer) {
            body.querySelector(`[data-dashboard-section="${keys[i]}"]`)
              ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
            return
          }
          if (pinned && tab === i) close()
          else activate(i, true)
        }
        if (composer) {
          button.setAttribute('aria-controls', panel.id)
          button.onpointerenter = event => { if (event.pointerType !== 'touch' && !pinned) activate(i) }
        }
        bar.append(button)
        stripButtons.push(button)
        stripValues.push(value)
      }
      if (composer) {
        const button = el('button', 'tab', t(tabLabels[i]))
        button.type = 'button'
        button.id = 'dashboard-tab-' + keys[i]
        button.setAttribute('role', 'tab')
        button.setAttribute('aria-controls', body.id)
        button.onclick = () => activate(i, true)
        button.onkeydown = event => {
          const next = { ArrowLeft: (i + 4) % 5, ArrowRight: (i + 1) % 5, Home: 0, End: 4 }[event.key]
          if (next == null) return
          event.preventDefault()
          activate(next, true)
          tabs[next].focus()
        }
        tabs.push(button)
        nav.append(button)
      }
    }
    if (composer) {
      shell.onpointerleave = delayHide
      bar.onpointerleave = delayHide
      panel.onpointerleave = delayHide
      panel.onpointerenter = () => clearTimeout(hideTimer)
      const outside = event => { if (!event.composedPath().includes(host)) close() }
      const escape = event => {
        if (event.key !== 'Escape' || panel.hidden) return
        const focused = shadow.activeElement
        close()
        if (focused && panel.contains(focused)) stripButtons[Math.min(tab, stripButtons.length - 1)].focus()
      }
      window.addEventListener('pointerdown', outside, true)
      window.addEventListener('keydown', escape)
      window.addEventListener('resize', position)
      host.disposeListeners = () => {
        window.removeEventListener('pointerdown', outside, true)
        window.removeEventListener('keydown', escape)
        window.removeEventListener('resize', position)
      }
    }

    const line = (label, value) => {
      const row = el('div', 'line')
      row.append(el('span', null, label), el('strong', null, value))
      body.append(row)
    }
    const section = (label, key) => {
      const headingNode = el('h3', null, label)
      if (key) headingNode.dataset.dashboardSection = key
      body.append(headingNode)
      return headingNode
    }
    const note = label => body.append(el('p', 'note', label))
    const meter = value => {
      const item = el('progress')
      item.max = 100
      item.value = Math.min(100, Math.max(0, value))
      item.setAttribute('aria-label', tab === 4 ? t(24) : t(tabLabels[tab]))
      body.append(item)
    }
    function barChart(rows, ariaLabel, parent = body) {
      const chart = el('div', 'column-chart')
      chart.setAttribute('role', 'img')
      chart.setAttribute('aria-label', ariaLabel)
      const max = Math.max(0, ...rows.map(row => Number(row.value) || 0))
      for (const row of rows) {
        const value = Math.max(0, Number(row.value) || 0)
        const item = el('div', 'column-item')
        const track = el('div', 'column-track')
        const fill = el('div', 'column-fill')
        fill.style.height = (max > 0 && value > 0 ? Math.max(2, value / max * 100) : 0) + '%'
        track.append(fill)
        item.append(el('strong', 'column-value', row.text), track, el('span', 'column-label', row.label))
        chart.append(item)
      }
      parent.append(chart)
      return chart
    }
    function showQuotas(quotas, key = 'quota') {
      section(t(5), key)
      if (!quotas.length) note(t(21))
      for (const q of quotas) {
        const duration = q.minutes === 300 ? t(22) : q.minutes === 10080 ? t(23)
          : q.minutes ? nf(q.minutes / 60, 1) + ' h' : t(5)
        line((q.id === 'codex' ? '' : q.name + ' · ') + duration,
          q.expired ? t(27) : percent(q.remaining))
        if (!q.expired) meter(q.remaining)
        note(t(25) + ' ' + date(q.reset) + ' · ' + t(26) + ' ' + date(q.at))
      }
    }
    function renderSpeedSection(s) {
      section(t(1), 'speed')
      line(t(7), speed(s?.speed.average))
      line(t(8), speed(s?.speed.latest))
      line(t(9), time(s?.speed.modelMs))
      line(t(10), time(s?.speed.tools))
      line(t(11), time(s?.speed.ttft))
      note(t(35))
    }
    function renderOverviewCharts(s, u) {
      const grid = el('div', 'chart-grid')
      const historyBlock = el('div', 'chart-block')
      historyBlock.append(el('h3', null, t(29)))
      barChart(['day', 'week', 'month'].map((key, i) => {
        const value = s?.history?.[key]?.total ?? null
        return { label: t(i + 18), value, text: nf(value) }
      }), t(29), historyBlock)
      grid.append(historyBlock)
      if (u?.models?.length) {
        const modelBlock = el('div', 'chart-block')
        modelBlock.append(el('h3', null, t(31)))
        barChart(u.models.map(([name, counts]) => ({
          label: name || '—',
          value: counts.total,
          text: nf(counts.total),
        })), t(31), modelBlock)
        grid.append(modelBlock)
      }
      body.append(grid)
    }
    function renderCacheSection(s, values, hasThread, u) {
      section(t(2), 'cache')
      line(t(2), values[1])
      if (s?.cache.percent != null) meter(s.cache.percent)
      line(t(12), hasThread ? nf(u.cached) : '—')
      line(t(13), hasThread ? nf(u.input) : '—')
      if (u?.agents) line(t(17), nf(u.delegated.cached) + ' / ' + nf(u.delegated.input))
    }
    function renderContextSection(s, values) {
      section(t(3), 'context')
      line(t(3), values[2])
      if (s?.context) {
        meter(s.context.percent)
        line(t(28), nf(s.context.used) + ' / ' + nf(s.context.limit))
        line(t(26), date(s.context.at))
      }
    }
    function renderUsageSection(s, hasThread, u) {
      section(t(4), 'usage')
      line(t(15), hasThread ? nf(u.total) : '—')
      line(t(13), hasThread ? nf(u.input) : '—')
      line(t(14), hasThread ? nf(u.output) : '—')
      line(t(16), hasThread ? nf(u.local.total) : '—')
      if (u?.agents) line(t(17) + ' (' + nf(u.agents) + ')', nf(u.delegated.total))
      section(t(29))
      for (const [i, key] of ['day', 'week', 'month'].entries())
        line(t(i + 18), nf(s?.history?.[key]?.total ?? null))
      if (u?.models.length) {
        section(t(31))
        for (const [name, counts] of u.models) line(name || '—', nf(counts.total))
      }
      note(t(36))
    }
    function renderSessionsSection(s) {
      section(t(33), 'sessions')
      const sessions = s?.threads ?? []
      if (!sessions.length) {
        note(t(21))
        return
      }
      const list = el('div', 'session-list')
      for (const item of sessions) {
        const button = el('button', 'session-row')
        button.type = 'button'
        const activeId = picked || s?.selected || ''
        button.setAttribute('aria-pressed', String(Boolean(activeId && activeId === item.id)))
        button.append(
          el('span', 'session-model', (item.model || t(33)) + ' · ' + date(item.at)),
          el('span', 'session-id', '#' + item.id.slice(-6)),
        )
        button.onclick = () => {
          picked = item.id
          thread.value = item.id
          if (fullpage) controls.onThreadChange?.(picked)
          else connectStream()
          render()
        }
        list.append(button)
      }
      body.append(list)
    }
    function render() {
      const s = snapshot
      const hasThread = Boolean(s?.selected)
      const u = s?.usage
      const mainQuota = (s?.quota ?? []).filter(q => q.id === 'codex')
      const fallbackQuota = mainQuota.length ? mainQuota : s?.quota ?? []
      const values = [speed(s?.speed.average), percent(s?.cache.percent), percent(s?.context?.percent),
        hasThread ? nf(u.total) : '—', fallbackQuota.length
          ? fallbackQuota.map(q => q.expired ? '—' : percent(q.remaining)).join(' / ') : '—']
      for (let i = 0; i < stripButtons.length; i++) {
        stripValues[i].textContent = values[i]
        stripButtons[i].setAttribute('aria-label', t(tabLabels[i]) + ' ' + values[i])
        if (composer) stripButtons[i].setAttribute('aria-expanded', String(!panel.hidden && i === tab))
      }
      if (sidebar) {
        sidebarTitle.textContent = t(0)
        for (let i = 0; i < tabs.length; i++) tabs[i].textContent = t(tabLabels[i])
        const summary = s ? (s.context ? t(3) + ' ' + values[2] : t(3) + ' —') : t(37)
        sidebarSummary.textContent = summary
        shell.dataset.open = String(open)
        host.dataset.codexDashboardSidebarOpen = String(open)
        toggle.setAttribute('aria-expanded', String(open))
        const action = open ? t(43) : t(42)
        toggle.setAttribute('aria-label', action)
        toggle.title = action
      }
      if (panel.hidden) return
      heading.textContent = t(0)
      state.textContent = offline ? t(40) : !s ? t(37) : s.running ? t(38) : s.model || ''
      link.textContent = t(30)
      if (pageURL) link.href = pageURL
      else link.removeAttribute('href')
      languageLabel.textContent = t(34)
      for (const [language, button] of languageButtons)
        button.setAttribute('aria-pressed', String(locale === language))
      for (let i = 0; i < tabs.length; i++) {
        tabs[i].textContent = t(tabLabels[i])
        tabs[i].tabIndex = i === tab ? 0 : -1
        tabs[i].setAttribute('aria-selected', String(i === tab))
      }
      if (tabs.length) body.setAttribute('aria-labelledby', tabs[tab].id)
      else body.removeAttribute('aria-labelledby')
      if ((!online || fullpage) && document.activeElement !== thread && shadow.activeElement !== thread) {
        thread.replaceChildren()
        const automatic = el('option', null, t(32))
        automatic.value = ''
        thread.append(automatic)
        for (const item of s?.threads ?? []) {
          const option = el('option', null, (item.model || t(33)) + ' · ' + date(item.at) + ' · ' + item.id.slice(-6))
          option.value = item.id
          thread.append(option)
        }
        thread.value = picked
        thread.setAttribute('aria-label', t(33))
      }
      const scroll = body.scrollTop
      body.replaceChildren()
      if (!composer) {
        renderOverviewCharts(s, u)
        renderSpeedSection(s)
        renderCacheSection(s, values, hasThread, u)
        renderContextSection(s, values)
        renderUsageSection(s, hasThread, u)
        showQuotas(s?.quota ?? [], 'quota')
        renderSessionsSection(s)
      } else if (tab === 0) {
        section(t(6))
        line(t(7), speed(s?.speed.average))
        line(t(8), speed(s?.speed.latest))
        line(t(9), time(s?.speed.modelMs))
        line(t(10), time(s?.speed.tools))
        line(t(11), time(s?.speed.ttft))
        note(t(35))
      } else if (tab === 1) {
        line(t(2), values[1])
        if (s?.cache.percent != null) meter(s.cache.percent)
        line(t(12), hasThread ? nf(u.cached) : '—')
        line(t(13), hasThread ? nf(u.input) : '—')
        if (u?.agents) line(t(17), nf(u.delegated.cached) + ' / ' + nf(u.delegated.input))
      } else if (tab === 2) {
        line(t(3), values[2])
        if (s?.context) {
          meter(s.context.percent)
          line(t(28), nf(s.context.used) + ' / ' + nf(s.context.limit))
          line(t(26), date(s.context.at))
        }
        showQuotas(fallbackQuota)
      } else if (tab === 3) {
        line(t(15), hasThread ? nf(u.total) : '—')
        line(t(13), hasThread ? nf(u.input) : '—')
        line(t(14), hasThread ? nf(u.output) : '—')
        line(t(16), hasThread ? nf(u.local.total) : '—')
        if (u?.agents) line(t(17) + ' (' + nf(u.agents) + ')', nf(u.delegated.total))
        section(t(29))
        for (const [i, key] of ['day', 'week', 'month'].entries()) line(t(i + 18), nf(s?.history[key].total))
        if (u?.models.length) {
          section(t(31))
          for (const [name, counts] of u.models) line(name || '—', nf(counts.total))
        }
        note(t(36))
      } else showQuotas(s?.quota ?? [])
      body.scrollTop = scroll
      position()
    }
    renderers.add(render)

    function isInteractive() {
      if (!composer || !host.isConnected) return false
      return stripButtons.every(button => {
        const rect = button.getBoundingClientRect()
        if (!rect.width || !rect.height) return false
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        return document.elementFromPoint(x, y) === host && button.contains(shadow.elementFromPoint(x, y))
      })
    }
    function isSidebarInteractive() {
      if (!sidebar || !host.isConnected) return false
      const rect = toggle.getBoundingClientRect()
      if (!rect.width || !rect.height) return false
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      const hit = shadow.elementFromPoint(x, y)
      return document.elementFromPoint(x, y) === host && Boolean(hit && (hit === toggle || toggle.contains(hit)))
    }
    function isFullpageInteractive() {
      if (!fullpage || !active || !host.isConnected || !backButton) return false
      const rect = backButton.getBoundingClientRect()
      if (!rect.width || !rect.height) return false
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      const hit = shadow.elementFromPoint(x, y)
      return document.elementFromPoint(x, y) === host && Boolean(hit && (hit === backButton || backButton.contains(hit)))
    }

    const api = {
      host,
      render,
      isInteractive,
      isSidebarInteractive,
      isFullpageInteractive,
      isOpen() { return active },
      setOpen,
      setExpire(handler) { expire = handler },
      update(data, url) {
        const signature = online ? JSON.stringify(data) : null
        const changed = !online || offline || signature !== snapshotSignature || pageURL !== url
        snapshot = data
        snapshotSignature = signature
        offline = false
        pageURL = url
        if (online) {
          clearTimeout(lease)
          lease = setTimeout(() => expire(), 25_000)
        }
        if (changed) render()
      },
      cleanup() {
        clearTimeout(lease)
        clearTimeout(hideTimer)
        connection?.close()
        renderers.delete(render)
        resize?.disconnect()
        window.removeEventListener('resize', positionFullpage)
        window.removeEventListener('keydown', onFullpageKey)
        host.disposeListeners?.()
        host.remove()
      },
      probe(mounts) {
        const theme = document.documentElement.dataset.dreamSkin ?? null
        host.toggleAttribute('data-codex-dashboard-theme', theme === 'active')
        host.dataset.codexDashboardAppearance = document.documentElement.dataset.theme ?? ''
        if (composer) {
          if (!host.isConnected || !mounts.placements.some(item => item.node === mountRow && item.placement === mountMode)) {
            host.remove()
            resize.disconnect()
            mountRow = null
            mountFooter = null
            mountMode = ''
            forceCompact = false
            close()
            for (const { placement, node, measure } of mounts.placements) {
              host.dataset.codexDashboardPlacement = placement
              shell.classList.toggle('compact', measure.clientWidth < 565)
              if (placement === 'composer-row') node.before(host)
              else node.prepend(host)
              if (!isInteractive()) {
                shell.classList.add('compact')
                if (!isInteractive()) { host.remove(); continue }
                forceCompact = measure.clientWidth >= 565
              }
              mountRow = node
              mountFooter = measure
              mountMode = placement
              resize.observe(measure)
              break
            }
          }
          return { mounted: host.isConnected && Boolean(mountMode), theme }
        }
        if (!mounts.sidebar) {
          host.remove()
          return { mounted: false, theme }
        }
        host.dataset.codexDashboardPlacement = 'sidebar'
        const { node } = mounts.sidebar
        const misplaced = !host.isConnected || host.parentElement !== node || node.children[1] !== host
        if (misplaced) {
          host.remove()
          const anchor = node.firstElementChild?.nextElementSibling ?? null
          node.insertBefore(host, anchor)
        }
        if (!isSidebarInteractive()) {
          host.remove()
          return { mounted: false, theme }
        }
        return { mounted: true, theme }
      },
    }
    render()
    if (!online) {
      document.body.append(host)
      connectStream = () => {
        connection?.close()
        const selection = picked
        const current = new EventSource('events' + (selection ? '?thread=' + encodeURIComponent(selection) : ''))
        connection = current
        current.onmessage = event => {
          if (current !== connection) return
          const data = JSON.parse(event.data)
          if (selection && data.selected !== selection) {
            picked = ''
            connectStream()
            return
          }
          api.update(data, null)
        }
        current.onerror = () => {
          if (current !== connection || offline) return
          offline = true
          snapshot = undefined
          render()
        }
      }
      connectStream()
      host.update = (data, url) => api.update(data, url)
      host.dispose = () => api.cleanup()
    }
    return api
  }

  if (!inline) {
    const standalone = createInstance('standalone')
    return standalone.host
  }

  globalThis.__codexDashboardV1?.dispose()
  let sidebarView
  let sidebarNode = null
  let requestedThread = null
  const fullView = createInstance('fullpage', {
    onThreadChange: id => { requestedThread = id || null },
    onOpenChange: () => sidebarView?.render(),
    onClose: () => sidebarView?.render(),
  })
  sidebarView = createSidebarEntry({
    isOpen: () => fullView.isOpen(),
    toggle: () => fullView.setOpen(!fullView.isOpen()),
  })
  const composerView = createInstance('composer')
  const host = composerView.host
  const expireAll = () => {
    composerView.cleanup()
    sidebarView.cleanup()
    fullView.cleanup()
    if (globalThis.__codexDashboardV1 === host) delete globalThis.__codexDashboardV1
  }
  composerView.setExpire(expireAll)
  sidebarView.setExpire(expireAll)
  fullView.setExpire(expireAll)

  const closeFullOnSidebarClick = event => {
    if (!fullView.isOpen() || !sidebarNode) return
    const path = event.composedPath()
    if (path.includes(sidebarView.host)) return
    if (path.includes(sidebarNode)) fullView.setOpen(false)
  }
  document.addEventListener('click', closeFullOnSidebarClick, true)

  host.probe = () => {
    const mounts = findComposer(document)
    sidebarNode = mounts.sidebar?.node ?? null
    const main = composerView.probe(mounts)
    const side = sidebarView.probe(mounts)
    return {
      candidates: mounts.candidates,
      mounted: Boolean(main.mounted && side.mounted),
      composerMounted: Boolean(main.mounted),
      sidebarMounted: Boolean(side.mounted),
      theme: main.theme ?? side.theme ?? null,
      composerFound: Boolean(mounts.composerFound),
      sidebarFound: Boolean(mounts.sidebarFound),
      fullpageOpen: fullView.isOpen(),
      requestedThread,
    }
  }
  host.update = (data, url) => {
    composerView.update(data, url)
    sidebarView.update(data, url)
    fullView.update(data, url)
  }
  host.verify = () => {
    const placement = composerView.host.dataset.codexDashboardPlacement || null
    if (!placement || !sidebarView.isSidebarInteractive()) return null
    if (fullView.isOpen()) return fullView.isFullpageInteractive() ? { placement, sidebar: true } : null
    return composerView.isInteractive() ? { placement, sidebar: true } : null
  }
  host.dispose = () => {
    document.removeEventListener('click', closeFullOnSidebarClick, true)
    composerView.cleanup()
    sidebarView.cleanup()
    fullView.cleanup()
    if (globalThis.__codexDashboardV1 === host) delete globalThis.__codexDashboardV1
  }
  globalThis.__codexDashboardV1 = host
  return host
}
