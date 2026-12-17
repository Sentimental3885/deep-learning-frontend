<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import AzhuMascot from './AzhuMascot.vue'

const props = defineProps({ title: String, sections: Array, active: String, link: Function, mascot: Boolean })
const nav = ref()
function revealCurrent() {
  const el = nav.value
  if (!el) return
  const current = el.querySelector('[aria-current="page"]')
  if (!current || el.scrollWidth <= el.clientWidth) return
  el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2
}
const observer = new ResizeObserver(revealCurrent)
onMounted(() => observer.observe(nav.value))
onUnmounted(() => observer.disconnect())
watch(() => props.active, revealCurrent, { flush:'post' })
</script>

<template>
  <nav ref="nav" class="staff-nav" :aria-label="title">
    <strong>{{ title }}<AzhuMascot v-if="mascot" full/></strong>
    <RouterLink v-for="[key,label,icon] in sections" :key="key" :to="link(key)"
      :aria-current="active === key ? 'page' : 'false'">
      <component :is="icon" :size="18"/>{{ label }}
    </RouterLink>
  </nav>
</template>
