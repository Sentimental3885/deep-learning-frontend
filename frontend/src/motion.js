import { nextTick } from 'vue'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

// Reveal the changed region without replacing the editor, its selection or its scroll position.
export const vReveal = {
  updated(el, { value, oldValue }) {
    if (value === oldValue || !value || reduced.matches || !el.animate) return
    el.getAnimations().find(a => a.id === 'local-reveal')?.cancel()
    el.animate({ opacity: [.45, 1], translate: ['0 5px', '0 0'] },
      { ...panelTiming(el), id: 'local-reveal' })
  },
}

// React to a confirmed change, never to initial loading or a filter revealing an old task.
export const vTaskFeedback = {
  updated(label, { value, oldValue }) {
    if (value === oldValue || reduced.matches || !label.animate) return
    const box = label.querySelector('input')
    box.animate({ scale: value ? [.85, 1.16, 1] : [.92, 1] }, panelTiming(label))
    if (value && label.classList.contains('home-task') && 'pseudoElement' in KeyframeEffect.prototype) {
      box.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0)'] },
        { ...panelTiming(label), pseudoElement: '::after' })
    }
    const text = label.querySelector('strong, .home-task-text')
    if (value && text) {
      text.animate({ textDecorationColor: ['transparent', 'currentColor'] }, panelTiming(label))
    }
  },
}

function panelTiming(element) {
  const styles = getComputedStyle(element)
  return {
    duration: parseFloat(styles.getPropertyValue('--motion-panel')),
    easing: styles.getPropertyValue('--ease-standard'),
  }
}

// Keep the bottom tabs in place while a new list loads, then release to natural height.
export const vFolderSize = {
  beforeUpdate(el, { value, oldValue }) {
    if (value.key === oldValue.key || reduced.matches || !el.animate) return
    const height = el.getBoundingClientRect().height
    el.getAnimations().find(animation => animation.id === 'folder-size')?.cancel()
    el.style.height = height + 'px'
    el.style.overflow = 'clip'
    el.style.minHeight = '0'
  },
  updated(el, { value }) {
    if (!el.style.height || value.busy) return
    const height = el.style.height
    el.style.height = el.style.minHeight = el.style.overflow = ''
    if (reduced.matches) return
    const target = el.getBoundingClientRect().height + 'px'
    if (height !== target) {
      el.animate({ height: [height, target], overflow: ['clip', 'clip'], minHeight: ['0px', '0px'] },
        { ...panelTiming(el), id: 'folder-size' })
    }
  },
}

// A switch can finish loading after the tab has already moved. Keep only its last direction.
const panels = new WeakMap()
export const vPanelMotion = {
  mounted(nav) {
    panels.set(nav, { active: nav.querySelector('.active') })
  },
  updated(nav, { value: busy }) {
    const state = panels.get(nav)
    const active = nav.querySelector('.active')
    const previous = state.active
    state.active = active
    if (reduced.matches || !nav.animate || !active || !nav.contains(previous)) {
      state.direction = 0
      return
    }
    const bottom = nav.classList.contains('bottom-folders')
    if (active === previous && !state.direction) return
    const timing = panelTiming(nav)
    if (active !== previous) {
      const forward = previous.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING
      state.direction = forward ? 1 : -1
      if (nav.classList.contains('folders')) {
        const lift = bottom ? -3 : 3
        for (const [tab, y] of [[active, lift], [previous, -lift]]) {
          tab.getAnimations().find(animation => animation.id === 'tab-lift')?.cancel()
          tab.animate({ translate: ['0 ' + y + 'px', '0 0'] }, { ...timing, id: 'tab-lift' })
        }
      }
    }
    if (!state.direction || busy) return
    const panel = bottom ? nav.previousElementSibling : nav.nextElementSibling
    const body = panel?.querySelector(':scope > .folder-content') ?? panel
    if (body) {
      state.animation?.cancel()
      state.animation = body.animate([
        { opacity: .35, translate: state.direction * 8 + 'px 0' },
        { opacity: 1, translate: '0 0' },
      ], timing)
    }
    state.direction = 0
  },
}

export async function dismissDialog(dialog, close) {
  if (dialog.inert) return
  if (!reduced.matches && dialog.getAnimations) {
    // If dismissed before the first paint, don't flash a full-size dialog.
    const entry = dialog.getAnimations().find(a => a.animationName === 'dialog-in')
    if (entry && entry.currentTime < 40) return close()
    dialog.inert = true
    dialog.classList.add('dismissing')
    const exit = dialog.getAnimations().find(animation => animation.animationName === 'dialog-out')
    if (exit) await exit.finished.catch(() => {})
    dialog.classList.remove('dismissing')
    dialog.inert = false
  }
  if (dialog.open) close()
}

function pageMotion(to, from) {
  if (!from.matched.length || to.matched[0] === from.matched[0] || reduced.matches) return
  if (from.path === '/learning/notebooks' && to.params.notebookId) return 'book-open'
  if (to.path === '/learning/notebooks' && from.params.notebookId) return 'book-close'
  if (to.meta.standalone || from.meta.standalone) return
  if (to.path === '/ai' && !to.query.chat) return 'assistant'
  const depth = route => route.params.assignmentId ? 2 : route.params.offeringId || route.path === '/timetable' ? 1 : 0
  const delta = depth(to) - depth(from)
  return delta > 0 ? 'forward' : delta < 0 ? 'back' : 'switch'
}

export function installPageMotion(router) {
  let active
  const root = document.documentElement
  if (!document.startViewTransition) {
    router.afterEach(async (to, from, failure) => {
      const direction = pageMotion(to, from)
      if (failure || !direction) return
      await nextTick()
      const main = document.querySelector('.app-shell > main, .notebook-editor')
      if (!main) return
      main.dataset.enter = direction
      const entry = main.getAnimations?.().find(a => a.animationName === 'page-in')
      if (entry) {
        entry.currentTime = 0
        entry.onfinish = () => delete main.dataset.enter
      }
    })
    return
  }

  router.beforeResolve((to, from) => {
    active?.skipTransition()
    const direction = pageMotion(to, from)
    if (!direction || document.hidden) return

    // Release navigation as soon as the old frame is captured. Never wait for data.
    return new Promise(resolve => {
      root.dataset.pageMotion = direction
      const transition = document.startViewTransition(() => new Promise(done => {
        const unregister = router.afterEach(target => {
          if (target !== to) return
          unregister()
          nextTick(done)
        })
        resolve()
      }))
      active = transition
      // A new navigation can skip the snapshot before it is ready.
      transition.ready.catch(() => {})
      transition.finished.finally(() => {
        if (active !== transition) return
        active = null
        delete root.dataset.pageMotion
      })
    })
  })
}
