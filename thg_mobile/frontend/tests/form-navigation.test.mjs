import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick, reactive } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { useFormGuard } from '../src/composables/useFormGuard.js'

// A small Vue host lets the real router run component guards without a browser or added dependencies.
const node = (props) => ({ ...props, getRootNode() {
  let root = this
  while (root.parent) root = root.parent
  return root
} })
const renderer = createRenderer({
  createElement: (tag) => node({ tag, children: [] }),
  createText: (text) => node({ text }), createComment: (text) => node({ text }),
  setText: (node, text) => { node.text = text },
  setElementText: (node, text) => { node.text = text; node.children = [] },
  patchProp: () => {},
  parentNode: (node) => node.parent,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1],
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = parent
    const index = anchor ? parent.children.indexOf(anchor) : -1
    parent.children.splice(index < 0 ? parent.children.length : index, 0, node)
  },
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = null
  },
})

async function fixture(t) {
  const values = new Map()
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  let draft
  const Form = defineComponent({
    setup() {
      const form = reactive({ reason: '' })
      const guard = useFormGuard('navigation-test', form, { isDirty: () => !!form.reason })
      const sheet = { open: false }
      guard.confirmSheet.value = {
        open() { sheet.open = true }, close() { sheet.open = false },
      }
      draft = { form, guard, sheet }
      return () => h('form')
    },
  })
  const Page = { render: () => h('main') }
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', component: Page }, { path: '/requests', component: Page },
    { path: '/form', component: Form }, { path: '/profile', component: Page },
  ] })
  const app = renderer.createApp({ render: () => h(RouterView) })
  app.use(router)
  app.mount(node({ children: [] }))
  t.after(() => { app.unmount(); delete globalThis.sessionStorage })
  await router.push('/')
  await router.isReady()
  await router.push('/requests')
  await router.push('/form')
  draft.form.reason = 'A draft to discard or continue'
  await nextTick()
  return { router, draft, values }
}

async function until(predicate) {
  for (let i = 0; i < 100; i++) {
    await new Promise((resolve) => setImmediate(resolve))
    if (predicate()) return
  }
  assert.fail('Navigation did not settle')
}

test('discard after Back completes that Back and does not add the discarded form to history', async (t) => {
  const { router, draft, values } = await fixture(t)
  router.back()
  await until(() => draft.sheet.open)
  assert.equal(router.currentRoute.value.path, '/form')
  draft.guard.discard()
  await until(() => router.currentRoute.value.path === '/requests')
  assert.equal(values.has('draft-navigation-test'), false)
  router.back()
  await until(() => router.currentRoute.value.path === '/')
})

test('continue editing keeps the draft and a later Back can still discard it', async (t) => {
  const { router, draft, values } = await fixture(t)
  router.back()
  await until(() => draft.sheet.open)
  draft.guard.keepEditing()
  await until(() => !draft.sheet.open)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(router.currentRoute.value.path, '/form')
  assert.ok(values.has('draft-navigation-test'))
  router.back()
  await until(() => draft.sheet.open)
  draft.guard.discard()
  await until(() => router.currentRoute.value.path === '/requests')
})

test('discard preserves replace navigation instead of turning it into a push', async (t) => {
  const { router, draft } = await fixture(t)
  const navigation = router.replace('/profile')
  await until(() => draft.sheet.open)
  draft.guard.discard()
  await navigation
  assert.equal(router.currentRoute.value.path, '/profile')
  router.back()
  await until(() => router.currentRoute.value.path === '/requests')
})

test('successful submission clears the draft even when a state watcher is queued', async (t) => {
  const { router, draft, values } = await fixture(t)
  draft.form.reason = 'Updated just before the request completes'
  draft.guard.done()
  await nextTick()
  assert.equal(values.has('draft-navigation-test'), false)
  await router.replace('/profile')
  assert.equal(draft.sheet.open, false)
  assert.equal(router.currentRoute.value.path, '/profile')
})
