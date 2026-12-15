<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AzhuMascot from './AzhuMascot.vue'
import { useMascotTips } from './mascotTips'

const props = defineProps({ quiet: Boolean })
const router = useRouter()
const storageKey = 'deep-sleep-assistant-position'
const launcher = ref()
const dragging = ref(false)
const position = ref(null)
const { tip, dismiss } = useMascotTips([
  '嗨，我是阿竹。有问题就来喊我。',
  '作业没头绪？可以来找我拆步骤。',
  '老师的要求太长？我可以陪你理一理。',
], () => !props.quiet && !dragging.value, 18_000)
const tipPlacement = computed(() => {
  if (!position.value || !launcher.value) return {}
  const width = document.documentElement.clientWidth
  const bubbleWidth = Math.min(216, width - 16)
  const { x, y } = position.value
  const launcherWidth = launcher.value.offsetWidth
  const left = Math.max(8, Math.min(width - bubbleWidth - 8, x + launcherWidth - bubbleWidth)) - x
  const topBar = parseFloat(getComputedStyle(launcher.value).getPropertyValue('--top')) || 0
  return { below: y < topBar + 76, style: { left: left + 'px', right: 'auto', '--tip-tail': (launcherWidth / 2 - left) + 'px' } }
})
const placement = computed(() => {
  if (!position.value) return undefined
  return {
    left: '0',
    top: '0',
    right: 'auto',
    bottom: 'auto',
    transform: 'translate3d(' + position.value.x + 'px, ' + position.value.y + 'px, 0)',
  }
})
let pointer
let suppressClick = false

function keepOnScreen(x, y) {
  const element = launcher.value
  const margin = 8
  const maxX = Math.max(margin, document.documentElement.clientWidth - element.offsetWidth - margin)
  const maxY = Math.max(margin, window.innerHeight - element.offsetHeight - margin)
  const headerHeight = parseFloat(getComputedStyle(element).getPropertyValue('--top')) || 0
  const minY = Math.min(maxY, headerHeight + margin)
  return {
    x: Math.min(maxX, Math.max(margin, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  }
}

function persistPosition() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(position.value))
  } catch {
    // The launcher remains movable when browser storage is disabled.
  }
}

function resize() {
  if (position.value) position.value = keepOnScreen(position.value.x, position.value.y)
}

function startDrag(event) {
  if (event.button !== 0 || !event.isPrimary) return
  suppressClick = false
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  if (tip.value) dismiss()
  const bounds = launcher.value.getBoundingClientRect()
  pointer = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left: bounds.left,
    top: bounds.top,
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

function move(event) {
  if (pointer?.id !== event.pointerId) return
  const dx = event.clientX - pointer.startX
  const dy = event.clientY - pointer.startY
  if (!dragging.value) {
    if (Math.hypot(dx, dy) < 6) return
    launcher.value.setPointerCapture(event.pointerId)
    dragging.value = true
    suppressClick = true
  }
  position.value = keepOnScreen(pointer.left + dx, pointer.top + dy)
}

function removeDragListeners() {
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
}

function endDrag(event) {
  if (pointer?.id !== event.pointerId) return
  const touchTap = event.type === 'pointerup' && event.pointerType === 'touch' && !dragging.value
    && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 6
    && launcher.value.contains(event.target)
  pointer = null
  removeDragListeners()
  if (dragging.value) persistPosition()
  dragging.value = false
  if (touchTap) {
    // Some browsers suppress the click from a tap after a captured touch drag.
    event.preventDefault()
    suppressClick = true
    router.push('/ai')
  }
}

function open(event, navigate) {
  if (suppressClick && event.detail > 0) {
    event.preventDefault()
    suppressClick = false
    return
  }
  navigate(event)
}

function moveWithKeyboard(event) {
  if (!event.shiftKey) return
  const offset = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key]
  if (!offset) return
  event.preventDefault()
  const bounds = launcher.value.getBoundingClientRect()
  position.value = keepOnScreen(bounds.left + offset[0], bounds.top + offset[1])
  persistPosition()
}

onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
      position.value = keepOnScreen(saved.x, saved.y)
    }
  } catch {
    // Invalid or unavailable storage falls back to the default corner.
  }
  window.addEventListener('resize', resize)
})
onUnmounted(() => {
  removeDragListeners()
  window.removeEventListener('resize', resize)
})
</script>

<template>
  <span id="assistant-move-hint" class="sr-only">可拖动。使用键盘时，按住 Shift 并按方向键移动。</span>
  <RouterLink to="/ai" custom v-slot="{ href, navigate }">
    <a
      ref="launcher"
      :href="href"
      class="assistant-entry"
      :class="{ dragging, 'azhu-speaking': tip }"
      :style="placement"
      aria-label="问阿竹，打开 AI 学习助手"
      aria-describedby="assistant-move-hint"
      draggable="false"
      @pointerdown="startDrag"
      @keydown="moveWithKeyboard"
      @click="open($event, navigate)"
    >
      <AzhuMascot full/>
      <span v-if="tip" :key="tip" class="azhu-tip launcher-tip" :class="{ 'tip-below': tipPlacement.below }" :style="tipPlacement.style" aria-hidden="true">{{ tip }}</span>
    </a>
  </RouterLink>
</template>
