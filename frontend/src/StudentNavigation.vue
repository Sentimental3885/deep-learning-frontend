<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { BookOpen, CalendarDays, ChevronDown, House, MessageSquare, Newspaper } from 'lucide-vue-next'
import { readerEnabled } from './api'
import { learningSections } from './learningSections'

const props = defineProps({ visible: { type:Boolean, default:true } })
const expanded = ref(false)
function closeOutside(event) {
  if (!navigation.value?.contains(event.target)) expanded.value = false
}
function escape(event) {
  if (!expanded.value) return
  event.stopPropagation()
  expanded.value = false
  navigation.value.querySelector('button').focus()
}
onMounted(() => document.addEventListener('pointerdown', closeOutside))
onUnmounted(() => document.removeEventListener('pointerdown', closeOutside))

defineEmits(['navigate'])
const route = useRoute()
const navigation = ref()
watch(() => [props.visible, route.fullPath], () => { expanded.value = false })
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
  { to: '/learning/calendar', label: '个人学习中心', children: learningSections, icon: CalendarDays },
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
  <nav ref="navigation" class="student-nav" aria-label="主导航" @keydown.esc="escape" @focusout="!navigation.contains($event.relatedTarget) && (expanded = false)">
    <div v-for="item in nav" :key="item.to" class="entry" :class="{ branch:item.children }">
      <RouterLink :to="item.to" :class="{ selected: current(item.to) }" @click="expanded = false; $emit('navigate')">
        <component :is="item.icon" :size="19" aria-hidden="true"/> {{ item.label }}
      </RouterLink>
      <template v-if="item.children">
        <button aria-label="个人学习中心子菜单" :aria-expanded="expanded" aria-controls="learning-links" @click="expanded = !expanded">
          <ChevronDown :size="16"/>
        </button>
        <div v-show="expanded" id="learning-links">
          <RouterLink v-for="[key,label,icon] in item.children" :key="key" :to="'/learning/' + key" @click="expanded = false; $emit('navigate')">
            <component :is="icon" :size="17"/> {{ label }}
          </RouterLink>
        </div>
      </template>
    </div>
  </nav>
</template>

<style scoped>
.entry { position:relative; }
.student-nav .branch > a { padding-right:34px; }
.branch button {
  position:absolute; top:2px; right:2px; width:30px; height:35px;
  display:grid; place-items:center; background:transparent; border:0; border-radius:7px;
}
.sidebar .branch button { height:40px; width:40px; }
.branch button:hover, #learning-links a.router-link-active { background:#dbe8fc; color:var(--blue); }
button[aria-expanded=true] svg { transform:rotate(180deg); }
#learning-links { padding:5px; margin-left:15px; border-left:2px solid #d5e0f2; }
.topbar #learning-links {
  position:absolute; left:0; top:calc(100% + 10px); min-width:100%; margin:0;
  background:white; border:1px solid var(--line); border-radius:12px; box-shadow:0 10px 25px #17376520;
}
@media(prefers-reduced-motion:no-preference) {
  button svg { transition:transform .2s; }
  #learning-links { animation:unfold .18s ease-out; }
  @keyframes unfold { from { opacity:0; transform:translateY(-5px); } }
}
</style>
