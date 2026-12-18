// In-page back links push a new history entry, so the router has no savedPosition for them.
const parents = new Map()
let stopWaiting

function parentPath(route) {
  if (route.params.assignmentId) return '/courses/' + route.params.offeringId
  if (route.path === '/timetable' || route.path.startsWith('/courses/')) return '/courses'
}

export function rememberCoursePosition(to, from, failure) {
  if (failure) return
  stopWaiting?.()
  if (parentPath(to) === from.path) {
    parents.set(from.path, { top: window.scrollY, term: from.query.term, type: from.query.type })
  } else if (!parentPath(to) && to.path !== '/courses') {
    parents.clear()
  }
}

export function restorePosition(to, from, saved) {
  let target = saved
  if (parentPath(from) === to.path) {
    const entry = parents.get(to.path)
    parents.delete(to.path)
    if (entry && (!entry.term || entry.term === to.query.term) &&
        (!entry.type || entry.type === to.query.type)) target ??= { top: entry.top }
  }
  if (!target) {
    const tabs = ['tasks', 'shared', 'final']
    const sameAssignment = tabs.includes(to.params.panel) && tabs.includes(from.params.panel) &&
      to.params.assignmentId === from.params.assignmentId && to.params.offeringId === from.params.offeringId
    const learningTab = to.params.tab && from.params.tab
    if (to.path === from.path || sameAssignment || learningTab) return
    return { top: 0 }
  }
  const top = target.top
  const fits = () => document.documentElement.scrollHeight >= top + window.innerHeight
  if (!top || fits()) return target

  // Wait for asynchronous lists to fill the document. Never pull a user back after they scroll.
  const observer = new ResizeObserver(() => {
    if (fits()) {
      stop()
      window.scrollTo(target)
    }
  })
  const controller = new AbortController()
  const timer = setTimeout(stop, 4000)
  function stop() {
    clearTimeout(timer)
    observer.disconnect()
    controller.abort()
    stopWaiting = undefined
  }
  stopWaiting = stop
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, stop, { passive: true, signal: controller.signal })
  }
  observer.observe(document.getElementById('app'))
  return target
}
