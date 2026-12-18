<script setup>
import { watch, ref } from 'vue'

defineProps({ open: Boolean })
const content = ref()

// Track the inner box, so changing the outer height never feeds back into measurement.
watch(content, (inner, _, cleanup) => {
  if (!inner) return
  const outer = inner.parentElement
  const measure = () => outer.style.setProperty('--fold-height', inner.getBoundingClientRect().height + 'px')
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(inner)
  cleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <Transition name="fold" @before-leave="el => el.inert = true">
    <div v-if="open" class="motion-fold">
      <div ref="content"><slot /></div>
    </div>
  </Transition>
</template>
