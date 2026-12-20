import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { runtime } from './api'

export function useRuntime() {
  const data = shallowRef(null)
  const busy = ref(false)
  const error = ref('')
  const seconds = ref(10)
  const controller = new AbortController()
  let timer

  function schedule() {
    clearTimeout(timer)
    if (seconds.value && !busy.value && !document.hidden && !controller.signal.aborted) {
      timer = setTimeout(load, seconds.value * 1000)
    }
  }

  async function load() {
    if (busy.value || document.hidden || controller.signal.aborted) return
    clearTimeout(timer)
    busy.value = true
    try {
      const result = await runtime(controller.signal)
      if (!Array.isArray(result?.requests?.minutes)) throw new Error('监控数据格式异常')
      data.value = result
      error.value = ''
    } catch (failure) {
      if (!controller.signal.aborted) error.value = failure.message || '无法获取监控数据'
    } finally {
      busy.value = false
      schedule()
    }
  }

  function visibilityChanged() {
    if (document.hidden) clearTimeout(timer)
    else if (seconds.value || !data.value) load()
  }
  watch(seconds, schedule)
  onMounted(() => {
    document.addEventListener('visibilitychange', visibilityChanged)
    load()
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    controller.abort()
    document.removeEventListener('visibilitychange', visibilityChanged)
  })
  return { data, busy, error, seconds, load }
}
