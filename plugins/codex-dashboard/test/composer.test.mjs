import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findComposer } from '../runtime/composer.mjs'

function visibleNode() {
  return { getClientRects: () => [{}] }
}

test('finds the left navigation as an embedded Dashboard mount', () => {
  const header = visibleNode()
  const content = visibleNode()
  const navigation = {
    ...visibleNode(),
    firstElementChild: header,
  }
  header.nextElementSibling = content
  const doc = {
    querySelectorAll(selector) {
      if (selector.includes('#app-shell-sidebar nav')) return [navigation]
      return []
    },
  }

  const result = findComposer(doc)
  assert.equal(result.sidebarFound, true)
  assert.equal(result.sidebar.node, navigation)
  assert.equal(result.sidebar.before, content)
  assert.equal(result.composerFound, false)
})

test('reports a missing sidebar without fabricating a mount point', () => {
  const result = findComposer({ querySelectorAll: () => [] })
  assert.equal(result.sidebarFound, false)
  assert.equal(result.sidebar, null)
})
