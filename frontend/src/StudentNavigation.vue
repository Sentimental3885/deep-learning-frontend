<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { BookOpen, CalendarDays, House, MessageSquare, Newspaper } from 'lucide-vue-next'
import { readerEnabled } from './api'

defineEmits(['navigate'])
const route = useRoute()
const navigation = ref()
function alignSelection() {
  const bar = navigation.value
  if (!bar) return
  const selected = bar.querySelector('.selected')
  bar.toggleAttribute('data-indicator', !!selected)
  if (!selected) return
  const rect = selected.getBoundingClientRect()
  const bounds = bar.getBoundingClientRect()
  bar.style.setProperty('--nav-x', rect.left - bounds.left - bar.clientLeft + 'px')
  bar.style.setProperty('--nav-y', rect.top - bounds.top - bar.clientTop + 'px')
  bar.style.setProperty('--nav-width', rect.width + 'px')
  bar.style.setProperty('--nav-height', rect.height + 'px')
}
const observer = new ResizeObserver(alignSelection)
onMounted(() => {
  alignSelection()
  observer.observe(navigation.value)
  for (const link of navigation.value.children) observer.observe(link)
})
onUnmounted(() => observer.disconnect())
watch(() => route.path, alignSelection, { flush: 'post' })
const nav = [
  { to: '/', label: '学习乐园', icon: House },
  { to: '/courses', label: '我的课程', icon: BookOpen },
  { to: '/learning/calendar', label: '个人学习中心', icon: CalendarDays },
  ...(readerEnabled ? [{ to: '/reader', label: '外刊学习助手', icon: Newspaper }] : []),
  { to: '/forum', label: '学习论坛', icon: MessageSquare },
]
function current(to) {
  if (to === '/') return route.path === '/'
  if (to === '/courses') return route.path.startsWith('/courses') || route.path === '/timetable'
  return route.path.startsWith(to.split('/').slice(0, 2).join('/'))
}
</script>

<template>
  <nav ref="navigation" class="student-nav" aria-label="主导航">
    <RouterLink v-for="item in nav" :key="item.to" :to="item.to" :class="{ selected: current(item.to) }" :aria-current="current(item.to) ? 'page' : undefined" @click="$emit('navigate')">
      <component :is="item.icon" :size="19" aria-hidden="true"/> {{ item.label }}
    </RouterLink>
  </nav>
</template>
