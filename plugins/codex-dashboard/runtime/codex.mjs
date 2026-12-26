import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer as createNetServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { findComposer } from './composer.mjs'
import { dashboardUI } from './ui.mjs'

const execFileAsync = promisify(execFile)
const mountKey = 'globalThis.__codexDashboardV1'
const localHost = '127.0.0.1'
const hostPattern = /^[A-Za-z0-9._-]+$/
const minPort = 1024
const maxPort = 65535
const launchTimeoutMs = 35_000
const probeTimeoutMs = 450

function validPort(port) {
  return Number.isInteger(port) && port >= minPort && port <= maxPort
}

export function isCodexTarget(target, port) {
  if (!validPort(port) || target?.type !== 'page' || !hostPattern.test(target.id || '')) return false
  try {
    const page = new URL(target.url)
    const socket = new URL(target.webSocketDebuggerUrl)
    const route = page.searchParams.get('initialRoute') ?? ''
    return page.protocol === 'app:' && page.host === '-' && page.pathname === '/index.html'
      && !route.startsWith('/avatar-overlay')
      && socket.protocol === 'ws:' && socket.hostname === localHost
      && Number(socket.port) === port
      && socket.pathname === '/devtools/page/' + target.id
  } catch { return false }
}

export async function codexTargets(port) {
  if (!validPort(port)) return []
  try {
    const response = await fetch('http://' + localHost + ':' + port + '/json/list', {
      redirect: 'error',
      signal: AbortSignal.timeout(probeTimeoutMs),
    })
    if (!response.ok) return []
    const targets = await response.json()
    return Array.isArray(targets) ? targets.filter(target => isCodexTarget(target, port)) : []
  } catch { return [] }
}

function readEndpoint(path) {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'))
    return validPort(value.port) ? value : null
  } catch { return null }
}

function writeEndpoint(path, value) {
  const temp = path + '.' + process.pid
  try {
    writeFileSync(temp, JSON.stringify(value), { mode: 0o600 })
    renameSync(temp, path)
  } finally {
    try { unlinkSync(temp) } catch {}
  }
}

async function portAvailable(port) {
  return new Promise(resolvePort => {
    const server = createNetServer()
    server.unref()
    server.once('error', () => resolvePort(false))
    server.listen({ host: localHost, port, exclusive: true }, () => {
      server.close(() => resolvePort(true))
    })
  })
}

function parseLauncherResult(stdout) {
  const lines = stdout.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    try { return JSON.parse(lines[i]) } catch {}
  }
  throw new Error('Codex launcher returned an invalid result')
}

async function invokeCodexLauncher(script, port, profilePath) {
  const powershell = join(process.env.SystemRoot || 'C:\\Windows',
    'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const { stdout } = await execFileAsync(powershell, [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
    '-File', script, '-Port', String(port), '-ProfilePath', profilePath,
  ], { windowsHide: true, timeout: 20_000, maxBuffer: 256 * 1024 })
  return parseLauncherResult(stdout)
}

export class CodexConnector {
  #launching = null
  #initialLaunchPending

  constructor({ dataDir, preferredPort = 9336, autoLaunch = false }) {
    if (!validPort(preferredPort)) throw new Error('Invalid Codex CDP port')
    this.dataDir = resolve(dataDir)
    this.preferredPort = preferredPort
    this.autoLaunch = Boolean(autoLaunch)
    this.#initialLaunchPending = this.autoLaunch
    this.endpointPath = join(this.dataDir, 'codex-cdp.json')
    this.profilePath = join(this.dataDir, 'codex-profile')
    this.launcherScript = fileURLToPath(new URL('./launch-codex.ps1', import.meta.url))
    this.launcher = { state: 'idle', port: null, pid: null, error: null, source: null, version: null }
  }

  get status() {
    return { ...this.launcher, preferredPort: this.preferredPort, profilePath: this.profilePath }
  }

  get version() {
    return this.launcher.version ?? null
  }

  async #existing() {
    const saved = readEndpoint(this.endpointPath)
    const ports = []
    if (saved) ports.push(saved.port)
    const limit = Math.min(maxPort, this.preferredPort + 15)
    for (let port = this.preferredPort; port <= limit; port++) {
      if (!ports.includes(port)) ports.push(port)
    }
    for (const port of ports) {
      const targets = await codexTargets(port)
      if (!targets.length) continue
      const sameEndpoint = saved?.port === port
      const endpoint = {
        port,
        pid: sameEndpoint ? saved.pid ?? null : null,
        profilePath: this.profilePath,
        version: sameEndpoint ? saved.version ?? null : null,
        updatedAt: new Date().toISOString(),
      }
      try {
        mkdirSync(this.dataDir, { recursive: true, mode: 0o700 })
        writeEndpoint(this.endpointPath, endpoint)
      } catch {}
      this.launcher = {
        state: 'ready',
        port,
        pid: endpoint.pid,
        error: null,
        source: sameEndpoint ? 'saved-endpoint' : 'discovered-endpoint',
        version: endpoint.version,
      }
      return { port, targets }
    }
    return null
  }

  async targets() {
    const existing = await this.#existing()
    if (existing) return existing.targets
    if (this.#initialLaunchPending && !this.#launching) {
      this.#initialLaunchPending = false
      void this.launch().catch(() => {})
    }
    return []
  }

  launch() {
    if (!this.#launching) this.#launching = this.#launch().finally(() => { this.#launching = null })
    return this.#launching
  }

  async #launch() {
    const existing = await this.#existing()
    if (existing) {
      try { await invokeCodexLauncher(this.launcherScript, existing.port, this.profilePath) } catch {}
      try { await activateTarget(existing.targets[0]) } catch {}
      return existing.targets
    }

    let port = null
    for (let candidate = this.preferredPort; candidate <= Math.min(maxPort, this.preferredPort + 15); candidate++) {
      if (await portAvailable(candidate)) {
        port = candidate
        break
      }
    }
    if (port == null) throw new Error('No free Codex CDP port was found')

    mkdirSync(this.profilePath, { recursive: true, mode: 0o700 })
    this.launcher = { state: 'starting', port, pid: null, error: null, source: 'plugin-launcher', version: null }
    try {
      const result = await invokeCodexLauncher(this.launcherScript, port, this.profilePath)
      if (!result || Number(result.port) !== port || !Number.isInteger(Number(result.pid))) {
        throw new Error('Codex launcher returned an unexpected result')
      }
      this.launcher.pid = Number(result.pid)
      this.launcher.version = typeof result.version === 'string' ? result.version : null

      const deadline = Date.now() + launchTimeoutMs
      while (Date.now() < deadline) {
        const targets = await codexTargets(port)
        if (targets.length) {
          const endpoint = {
            port,
            pid: this.launcher.pid,
            profilePath: this.profilePath,
            version: this.launcher.version,
            updatedAt: new Date().toISOString(),
          }
          writeEndpoint(this.endpointPath, endpoint)
          this.launcher = {
            state: 'ready',
            port,
            pid: this.launcher.pid,
            error: null,
            source: 'plugin-launcher',
            version: this.launcher.version,
          }
          return targets
        }
        await new Promise(resolveWait => setTimeout(resolveWait, 300))
      }
      throw new Error('Codex did not expose its local Dashboard connection in time')
    } catch (error) {
      this.launcher = {
        state: 'failed',
        port,
        pid: this.launcher.pid,
        error: error.message,
        source: 'plugin-launcher',
        version: this.launcher.version,
      }
      throw error
    }
  }
}

function evaluate(ws, id, expression) {
  return new Promise((resolve, reject) => {
    const finish = (error, value) => {
      clearTimeout(timer)
      ws.removeEventListener('message', message)
      ws.removeEventListener('close', closed)
      if (error) reject(error)
      else resolve(value)
    }
    const closed = () => finish(new Error('Codex window disconnected'))
    const message = event => {
      let reply
      try { reply = JSON.parse(event.data) } catch { return }
      if (reply.id !== id) return
      if (reply.error || reply.result?.exceptionDetails) {
        const detail = reply.result?.exceptionDetails?.exception?.description
          || reply.result?.exceptionDetails?.text || reply.error?.message
        finish(new Error('Codex renderer rejected the Dashboard request'
          + (detail ? ': ' + detail.split('\n')[0] : '')))
      } else finish(null, reply.result?.result?.value)
    }
    const timer = setTimeout(() => finish(new Error('Codex window timed out')), 3000)
    ws.addEventListener('message', message)
    ws.addEventListener('close', closed, { once: true })
    try {
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate',
        params: { expression, returnByValue: true } }))
    } catch (error) { finish(error) }
  })
}

async function sendCommand(ws, id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const finish = (error, value) => {
      clearTimeout(timer)
      ws.removeEventListener('message', message)
      ws.removeEventListener('close', closed)
      if (error) reject(error)
      else resolve(value)
    }
    const closed = () => finish(new Error('Codex window disconnected'))
    const message = event => {
      let reply
      try { reply = JSON.parse(event.data) } catch { return }
      if (reply.id !== id) return
      if (reply.error) finish(new Error(reply.error.message || 'Codex command failed'))
      else finish(null, reply.result)
    }
    const timer = setTimeout(() => finish(new Error('Codex window timed out')), 3000)
    ws.addEventListener('message', message)
    ws.addEventListener('close', closed, { once: true })
    try { ws.send(JSON.stringify({ id, method, params })) } catch (error) { finish(error) }
  })
}

async function activateTarget(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Codex connection timed out')), 2000)
      ws.addEventListener('open', () => { clearTimeout(timer); resolve() }, { once: true })
      ws.addEventListener('error', () => {
        clearTimeout(timer)
        reject(new Error('Codex connection unavailable'))
      }, { once: true })
    })
    let id = 0
    try {
      const current = await sendCommand(ws, ++id, 'Browser.getWindowForTarget', { targetId: target.id })
      if (current?.windowId != null && current.bounds?.windowState === 'minimized') {
        await sendCommand(ws, ++id, 'Browser.setWindowBounds', {
          windowId: current.windowId,
          bounds: { windowState: 'normal' },
        })
      }
    } catch {}
    await sendCommand(ws, ++id, 'Page.bringToFront')
  } finally { ws.close() }
}

export async function withTarget(target, action) {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Codex connection timed out')), 2000)
      ws.addEventListener('open', () => { clearTimeout(timer); resolve() }, { once: true })
      ws.addEventListener('error', () => {
        clearTimeout(timer)
        reject(new Error('Codex connection unavailable'))
      }, { once: true })
    })
    let id = 0
    return await action(expression => evaluate(ws, ++id, expression))
  } finally { ws.close() }
}

export async function attach(target, css, select, summarize, panelURL) {
  return withTarget(target, async run => {
    const probe = await run('(' + mountKey + ' ?? (' + dashboardUI.toString() + ')('
      + JSON.stringify(css) + ', true, ' + findComposer.toString() + ')).probe()')
    const selected = select(probe)
    const verification = await run('(() => { const view = globalThis.__codexDashboardV1; '
      + 'view?.update(' + JSON.stringify(summarize(selected)) + ',' + JSON.stringify(panelURL) + '); '
      + 'return view?.verify?.() ?? null })()')
    const placement = verification && typeof verification === 'object'
      ? verification.placement : verification
    const sidebar = Boolean(verification && typeof verification === 'object' && verification.sidebar)
    return {
      mounted: Boolean(probe.mounted),
      composerMounted: Boolean(probe.composerMounted),
      sidebarMounted: Boolean(probe.sidebarMounted),
      theme: probe.theme,
      selected,
      composerFound: Boolean(probe.composerFound),
      sidebarFound: Boolean(probe.sidebarFound),
      placement: placement ?? null,
      sidebar,
    }
  })
}

export async function detach(target) {
  return withTarget(target, run => run(mountKey + '?.dispose()'))
}
