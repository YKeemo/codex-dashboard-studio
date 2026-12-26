import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isCodexTarget } from '../runtime/codex.mjs'

const target = (overrides = {}) => ({
  id: 'ABC123',
  type: 'page',
  url: 'app://-/index.html?restoreLastRoute=1',
  webSocketDebuggerUrl: 'ws://127.0.0.1:9336/devtools/page/ABC123',
  ...overrides,
})

test('accepts only a loopback Codex page for the configured CDP port', () => {
  assert.equal(isCodexTarget(target(), 9336), true)
  assert.equal(isCodexTarget(target(), 9335), false)
  assert.equal(isCodexTarget(target({ type: 'service_worker' }), 9336), false)
  assert.equal(isCodexTarget(target({ url: 'https://example.test/' }), 9336), false)
  assert.equal(isCodexTarget(target({
    url: 'app://-/index.html?initialRoute=%2Favatar-overlay',
  }), 9336), false)
  assert.equal(isCodexTarget(target({
    webSocketDebuggerUrl: 'ws://127.0.0.1:9336/devtools/page/OTHER',
  }), 9336), false)
})
