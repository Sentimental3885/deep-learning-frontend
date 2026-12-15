import { onMounted, onUnmounted, shallowRef, watch } from 'vue'

export function useMascotTips(tips, enabled, firstDelay) {
  const tip = shallowRef(null)
  const interval = () => 50_000 + Math.random() * 25_000
  let timer
  let next = 0

  function schedule(delay) {
    clearTimeout(timer)
    if (!enabled() || document.hidden) return
    timer = setTimeout(() => {
      const editing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]')
      if (editing) schedule(interval())
      else show()
    }, delay)
  }

  function show() {
    if (!enabled() || document.hidden) return
    clearTimeout(timer)
    tip.value = tips[next]
    next = (next + 1) % tips.length
    resume()
  }

  function dismiss() {
    tip.value = null
    schedule(interval())
  }

  function hold() {
    clearTimeout(timer)
  }

  function resume() {
    if (!tip.value) return
    hold()
    timer = setTimeout(dismiss, 6000)
  }

  watch(enabled, () => {
    tip.value = null
    schedule(firstDelay)
  })
  onMounted(() => {
    schedule(firstDelay)
    document.addEventListener('visibilitychange', dismiss)
  })
  onUnmounted(() => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', dismiss)
  })

  return { tip, show, dismiss, hold, resume }
}
