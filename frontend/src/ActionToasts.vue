<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CheckCircle2 } from 'lucide-vue-next'

const route = useRoute()
const messages = ref([])
const timers = new Map()
function remove(text) {
  clearTimeout(timers.get(text))
  timers.delete(text)
  messages.value = messages.value.filter(item => item !== text)
}
function show(text) {
  if (timers.has(text)) remove(text)
  if (messages.value.length === 3) remove(messages.value[0])
  messages.value.push(text)
  timers.set(text, setTimeout(() => remove(text), 2600))
}
function clear() {
  messages.value.forEach(remove)
}
watch(() => route.path, clear)
onUnmounted(clear)
defineExpose({ show })
</script>

<template>
  <TransitionGroup tag="div" class="action-toasts" name="toast" role="status" aria-live="polite">
    <p v-for="text in messages" :key="text"><CheckCircle2 :size="17" aria-hidden="true"/>{{ text }}</p>
  </TransitionGroup>
</template>

<style scoped>
.action-toasts {
  position: fixed;
  z-index: 10;
  bottom: max(24px, env(safe-area-inset-bottom));
  inset-inline: 0;
  margin-inline: auto;
  width: min(380px, calc(100% - 32px));
  display: grid;
  justify-items: center;
  gap: 8px;
  pointer-events: none;
}
p {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--ink);
  font-size: .9rem;
  box-shadow: 0 6px 22px #17243e1c;
}
svg { color: #28614c; }
@media (max-width: 540px) {
  .action-toasts {
    inset-inline: 12px 124px;
    width: auto;
    bottom: max(14px, env(safe-area-inset-bottom));
  }
  p { padding: 9px 12px; }
}
@media (prefers-reduced-motion: no-preference) {
  .toast-enter-active, .toast-move { transition: transform var(--motion-panel) var(--ease-standard), opacity var(--motion-fast); }
  .toast-leave-active { transition: opacity var(--motion-fast); }
  .toast-enter-from { opacity: 0; transform: translateY(8px); }
  .toast-leave-to { opacity: 0; }
}
</style>
