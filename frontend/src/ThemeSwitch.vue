<script setup>
import { syncFrameMedia } from './theme.js'
import { ref } from 'vue'
const dark = ref(document.documentElement.dataset.theme === 'dark')
function applyTheme() {
  dark.value = !dark.value
  const theme = dark.value ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  document.querySelectorAll('iframe[data-themed]').forEach(syncFrameMedia)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark.value ? '#111c2c' : '#f4f5f8')
  try { localStorage.setItem('dl-theme',theme) } catch { /* private browsing */ }
}
let transition
function toggle(event) {
  const root = document.documentElement
  if (!document.startViewTransition || root.dataset.pageMotion ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return applyTheme()
  const box = event.currentTarget.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  transition?.skipTransition()
  root.style.setProperty('--light-origin', x + 'px ' + y + 'px')
  root.style.setProperty('--light-radius', Math.ceil(radius) + 'px')
  root.toggleAttribute('data-light-motion', true)
  const current = document.startViewTransition(applyTheme)
  transition = current
  current.ready.catch(() => {})
  current.finished.finally(() => {
    if (transition !== current) return
    transition = null
    root.removeAttribute('data-light-motion')
    root.style.removeProperty('--light-origin')
    root.style.removeProperty('--light-radius')
  })
}
</script>
<template>
  <button type="button" role="switch" aria-label="夜间模式" :aria-checked="dark" :title="dark?'切换到白天模式':'切换到夜间模式'" class="day-night" @click="toggle">
    <svg viewBox="0 0 112 52" aria-hidden="true">
      <defs>
        <clipPath id="sky-window"><rect x="2" y="2" width="108" height="48" rx="24"/></clipPath>
        <linearGradient id="rim" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a1b8d2"/></linearGradient>
        <linearGradient id="sunlight" x2="0" y2="1"><stop stop-color="#fff3c1"/><stop offset=".5" stop-color="#ffce65"/><stop offset="1" stop-color="#f8b643"/></linearGradient>
      </defs>
      <rect x="1" y="1" width="110" height="50" rx="25" fill="url(#rim)"/>
      <g clip-path="url(#sky-window)">
        <path fill="#94d6ea" d="M0 0h112v52H0z"/>
        <g class="clouds" fill="#f8fdff">
          <path opacity=".72" d="M72 21a6 6 0 0 1 1-12 9 9 0 0 1 16 4 6 6 0 1 1 3 9z"/>
          <path d="M59 51q-3-10 6-12a8 8 0 0 1 9-9 11 11 0 0 1 20 5q11-4 14 12v7H46z"/>
        </g>
        <g class="night">
          <path fill="#1d3553" d="M0 0h112v52H0z"/>
          <path fill="#344e70" d="M0 40Q15 32 40 39T112 36V52H0Z"/>
          <path fill="#263e5d" d="M0 44Q24 46 51 39T112 40V52H0Z"/>
          <path fill="#e1f4ff" d="M22 9l1 3 3 1-3 1-1 3-1-3-3-1 3-1zm22 10 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>
          <circle v-for="(p,i) in [[10,23],[29,30],[13,35],[33,9],[53,32],[59,12],[38,16],[62,25],[49,7]]" :key="i" :cx="p[0]" :cy="p[1]" r=".65" fill="white"/>
        </g>
        <g class="orb">
          <circle cx="26" cy="26" r="21" fill="url(#sunlight)" stroke="#fff9e8" stroke-width="2"/>
          <g class="rays" stroke="#fff3c3" stroke-linecap="round"><path v-for="i in 12" :key="i" d="M26 8v2" :transform="'rotate('+i*30+' 26 26)'"/></g>
          <g class="night">
            <circle cx="26" cy="26" r="21" fill="#263e5a" stroke="url(#rim)" stroke-width="2"/>
            <path d="M28 6A20 20 0 1 0 39 41A20 20 0 0 1 28 6" fill="#eff6f6"/>
            <g fill="#c7dae3"><circle cx="14" cy="22" r="2"/><circle cx="18" cy="35" r="1.5"/><circle cx="17" cy="15" r=".9"/></g>
          </g>
          <ellipse cx="26" cy="15" rx="15" ry="7" fill="#fff" opacity=".17"/>
        </g>
      </g>
    </svg>
  </button>
</template>
<style scoped>
button.day-night { display:grid; place-items:center; flex:none; width:78px; min-height:40px; padding:0; border:0; border-radius:24px; background:transparent }
svg { width:100%; border-radius:30px; filter:drop-shadow(0 2px 3px #10274426) }
.orb { filter:drop-shadow(1px 2px 2px #13304a50) }
.night { opacity:0 }
[aria-checked=true] .night { opacity:1 }
[aria-checked=true] .orb { transform:translateX(60px) }
[aria-checked=true] .clouds { transform:translateY(24px) }
@media(prefers-reduced-motion:no-preference) {
  .orb,.clouds { transition:transform .34s cubic-bezier(.25,.85,.27,1.06) }
  .night { transition:opacity var(--motion-panel) }
  button.day-night { transition: scale var(--motion-fast) var(--ease-standard); }
  button.day-night:active { scale:.95; }
}
@media(max-width:780px){button.day-night{width:60px}}
</style>
