<script setup>
import FeedbackList from './FeedbackList.vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import { Check, FileText, Upload, X } from 'lucide-vue-next'
import { removeDraft, requestId, upload } from './api'
import { sizeLabel } from './shared'
const props = defineProps({ limit: { type: Number, default: 3 }, disabled: Boolean })
const files = defineModel({ type: Array, required: true })
const pending = defineModel('pending', { type: Boolean, default: false })
const picker = ref()
const court = ref()
const rim = ref()
const hovering = ref(false)
const error = ref('')
const queued = ref([])
const transferring = ref('')
const progress = ref(null)
const shot = ref(null)
const score = ref(0)
const trail = [7, 15, 23, 31, 39, 47, 55, 63]
const states = {
  waiting: '等待上传', preparing: '正在准备', saving: '正在保存',
  uploading: '正在上传', confirming: '正在确认', uploaded: '已上传', failed: '上传失败',
}
const fileRows = computed(() => [
  ...files.value.map(file => ({ ...file, phase: 'uploaded', percent: 100 })),
  ...queued.value.map((file, index) => ({
    ...file,
    ...(index === 0 && progress.value ? progress.value : { phase: 'waiting', percent: 0 }),
  })),
])
let controller
let disposed = false
let release = 0
const accept = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.png,.jpg,.jpeg,.gif,.webp,.bmp'

function fileExtension(file) {
  return file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()
}
function tossFile(file, point) {
  shot.value = null
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !CSS.supports('offset-path', 'path("M 0 0 L 1 1")')) return
  const area = court.value.getBoundingClientRect()
  const basket = rim.value.getBoundingClientRect()
  const targetX = basket.left + basket.width / 2 - area.left
  const targetY = basket.top + basket.height / 2 - area.top
  const clamp = (value, max) => Math.min(max - 17, Math.max(17, value))
  let startX = point ? clamp(point.x - area.left, area.width) : area.width * .18
  let startY = point ? clamp(point.y - area.top, area.height) : area.height * .92
  if (Math.abs(startX - targetX) < 48) {
    startX = targetX + (startX > targetX ? 1 : -1) * Math.min(72, area.width * .28)
    startY = Math.max(startY, area.height * .8)
  }
  const apexX = startX + (targetX - startX) * .58
  const apexY = Math.max(8, Math.min(startY, targetY) - area.height * .52)
  const exitY = Math.min(area.height - 12, targetY + 41)
  shot.value = {
    id: ++release,
    extension: fileExtension(file).slice(0, 4).toUpperCase(),
    path: 'path("M ' + startX + ' ' + startY + ' Q ' + apexX + ' ' + apexY + ' ' + targetX + ' ' + targetY + ' L ' + targetX + ' ' + exitY + '")',
  }
}

async function add(list, point) {
  if (props.disabled || pending.value || disposed || !list.length) return
  error.value = ''
  if (list.length + files.value.length > props.limit) {
    error.value = '还可添加 ' + Math.max(0, props.limit - files.value.length) + ' 个附件。'
    return
  }
  for (const file of list) {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    if (!accept.split(',').includes(extension) || file.size > 20 * 1024 * 1024 || file.size === 0) {
      error.value = '请选择 PDF、Office、ZIP 或图片，单个文件须大于 0 且不超过 20 MB。'
      return
    }
  }
  queued.value = Array.from(list, file => ({ file, key: requestId(), filename: file.name, fileSize: file.size }))
  progress.value = null
  await transferQueue(point)
}
async function transferQueue(point) {
  if (props.disabled || pending.value || disposed || !queued.value.length) return
  if (queued.value.length + files.value.length > props.limit) {
    error.value = '可用附件名额不足，请先移除部分附件。'
    return
  }
  error.value = ''
  tossFile(queued.value[0].file, point)
  pending.value = true
  controller = new AbortController()
  try {
    while (queued.value.length) {
      const { file, key, filename, fileSize } = queued.value[0]
      transferring.value = filename
      progress.value = { phase: 'preparing', percent: null }
      const id = await upload(file, controller.signal, (phase, percent) => {
        if (!disposed) progress.value = { phase, percent }
      })
      if (disposed) {
        await removeDraft(id).catch(() => {})
        return
      }
      queued.value.shift()
      if (!files.value.some(entry => entry.id === id)) {
        files.value = [...files.value, { id, key, filename, fileSize }]
        score.value++
      }
      progress.value = null
    }
  } catch (failure) {
    if (!disposed) {
      progress.value = { phase: 'failed', percent: progress.value?.percent ?? 0 }
      error.value = '上传「' + transferring.value + '」失败。' + (failure.status === undefined ? '请检查网络后重试。' : failure.message)
    }
  } finally {
    transferring.value = ''
    pending.value = false
  }
}
function pick(event) {
  const selection = Array.from(event.target.files)
  event.target.value = ''
  add(selection)
}
async function remove(file) {
  if (pending.value || props.disabled) return
  if (file.phase !== 'uploaded') {
    if (queued.value[0]?.key === file.key) {
      progress.value = null
      error.value = ''
    }
    queued.value = queued.value.filter(item => item.key !== file.key)
    return
  }
  error.value = ''
  pending.value = true
  try {
    const kept = files.value.filter(item => item.key !== file.key)
    if (!kept.some(item => item.id === file.id)) await removeDraft(file.id)
    if (!disposed) files.value = kept
  } catch (failure) {
    error.value = failure.message
  } finally {
    pending.value = false
  }
}
function drop(event) {
  hovering.value = false
  add(event.dataTransfer.files, { x: event.clientX, y: event.clientY })
}
function leaveCourt(event) {
  if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) hovering.value = false
}
onBeforeUnmount(() => {
  disposed = true
  controller?.abort()
})
</script>
<template>
  <div class="upload-panel">
    <div class="split">
      <h3>上传附件</h3>
      <span class="pill" aria-live="polite">已添加 <span :key="score" :class="{ 'upload-score': score }">{{ files.length }}</span> / {{ Math.max(limit, 0) }}</span>
    </div>
    <div ref="court" class="upload-court" @dragover.prevent="hovering = $event.dataTransfer.types.includes('Files')" @dragleave="leaveCourt" @drop.prevent="drop">
      <button type="button" class="drop-zone" :class="{ hovering }" :disabled="disabled || pending || limit <= files.length" @click="picker.click()">
        <span class="drop-copy">
          <span class="drop-symbol"><Upload :size="21" aria-hidden="true"/></span>
          <strong>{{ transferring ? '正在处理附件…' : hovering ? '松手投进篮筐' : '把文件拖进篮筐' }}</strong>
          <span>或点击选择文件</span>
        </span>
        <svg class="basket" viewBox="0 0 160 105" fill="none" aria-hidden="true">
          <rect x="26" y="3" width="108" height="54" rx="4" stroke="#e76c3c" stroke-width="2"/>
          <rect x="67" y="39" width="26" height="18" rx="2" stroke="#e76c3c" stroke-width="1.5"/>
          <g :key="shot?.id ?? 0" class="basket-net" :class="{ 'basket-net-moving': shot }" @animationend.self="shot = null">
            <path d="M24 60 46 98H114L136 60M37 73H123M41 85H119M41 61 58 98 73 61 88 98 105 61 119 88M122 61 102 98 88 61 71 98 55 61 45 85" stroke="#a4b2c4" stroke-width="1.5" stroke-linejoin="round"/>
          </g>
          <ellipse ref="rim" class="basket-rim" cx="80" cy="61" rx="58" ry="5" stroke="#e76c3c" stroke-width="3"/>
        </svg>
      </button>
      <span v-if="shot" :key="shot.id" class="toss-layer" :style="{ '--toss-path': shot.path }" aria-hidden="true">
        <span v-for="distance in trail" :key="distance" class="toss-dot" :style="{ offsetDistance: distance + '%' }"/>
        <span class="toss-file">
          <span class="toss-file-lines"/>
          <span class="toss-file-type">{{ shot.extension }}</span>
        </span>
      </span>
    </div>
    <input ref="picker" class="sr-only" type="file" tabindex="-1" aria-label="选择附件" :accept="accept" :multiple="limit > 1" @change="pick">
    <small class="muted">PDF、Office、ZIP 或图片，单个文件不超过 20 MB</small>
    <FeedbackList class="upload-files">
      <div v-for="file in fileRows" :key="file.key" class="upload-file-row" :data-phase="file.phase">
        <div class="upload-file-icon" aria-hidden="true"><FileText :size="19"/></div>
        <div class="upload-file-content">
          <div class="upload-file-meta">
            <strong>{{ file.filename }}</strong>
            <small>{{ sizeLabel(file.fileSize) }}</small>
          </div>
          <div class="upload-file-meter">
            <progress max="100" :value="file.percent ?? undefined" :aria-label="file.filename + '的上传进度'"/>
            <small class="upload-file-status">
              <Check v-if="file.phase === 'uploaded'" :size="13" aria-hidden="true"/>
              {{ file.phase === 'uploading' ? file.percent + '%' : states[file.phase] }}
            </small>
          </div>
        </div>
        <button type="button" class="icon-button" :disabled="disabled || pending" :aria-label="'移除 ' + file.filename" @click="remove(file)"><X :size="17"/></button>
      </div>
    </FeedbackList>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button v-if="queued.length && !pending" type="button" class="button" :disabled="disabled" @click="transferQueue()">重试剩余附件（{{ queued.length }}）</button>
  </div>
</template>
