<script setup>
import { ref, watch } from 'vue'

const props = defineProps({ file: { type: Blob, required: true } })
const stage = ref(null)
const current = ref(0)
const count = ref(0)
const busy = ref(false)
const error = ref('')
const retry = ref(0)
let viewer

watch([stage, () => props.file, retry], async ([element, file], _, cleanup) => {
  if (!element) return
  const controller = new AbortController()
  const { signal } = controller
  let deck
  cleanup(() => {
    controller.abort()
    deck?.destroy()
    viewer = null
  })
  current.value = count.value = 0
  busy.value = true
  error.value = ''
  try {
    const { PptxViewer, RECOMMENDED_ZIP_LIMITS } = await import('@aiden0z/pptx-renderer')
    if (signal.aborted) return
    deck = new PptxViewer(element, {
      externalMedia: 'block', zipLimits: RECOMMENDED_ZIP_LIMITS,
      fitMode: 'contain', lazyMedia: true, lazySlides: true, pdfjs: false,
    })
    await deck.open(file, { renderMode: 'slide', signal })
    if (signal.aborted) return
    if (!deck.slideCount) throw new Error()
    viewer = deck
    count.value = deck.slideCount
  } catch {
    if (!signal.aborted) error.value = '无法打开这份幻灯片，请重试或下载原文件。'
  } finally {
    if (!signal.aborted) busy.value = false
  }
}, { flush: 'post' })

async function turn(step) {
  const page = current.value + step
  if (!viewer || busy.value || page < 0 || page >= count.value) return
  const deck = viewer
  busy.value = true
  try {
    await deck.renderSlide(page)
    if (deck === viewer) current.value = page
  } catch {
    if (deck === viewer) error.value = '本页渲染失败，请重试或下载原文件。'
  } finally {
    if (deck === viewer) busy.value = false
  }
}
</script>

<template>
  <div class="slides" tabindex="0" aria-label="幻灯片预览，使用左右方向键翻页"
    @keydown.left.prevent="turn(-1)" @keydown.right.prevent="turn(1)">
    <p v-if="error" role="alert">{{ error }} <button class="text-button" @click="retry++">重试</button></p>
    <p v-else-if="busy && !count" role="status">正在渲染幻灯片…</p>
    <div ref="stage" class="stage" :aria-busy="busy" :class="{ hidden: error || !count }"></div>
    <div v-if="count && !error" class="split">
      <button class="button" :disabled="busy || !current" @click="turn(-1)">上一页</button>
      <span aria-live="polite">{{ current + 1 }} / {{ count }}</span>
      <button class="button" :disabled="busy || current + 1 === count" @click="turn(1)">下一页</button>
    </div>
  </div>
</template>

<style scoped>
.slides { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.stage { width: 100%; overflow: auto; background: white; box-shadow: 0 0 0 1px #dde2ea; }
.stage.hidden { visibility: hidden; max-height: 0; }
</style>
