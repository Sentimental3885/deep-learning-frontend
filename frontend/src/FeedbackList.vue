<script setup>
// Keep departing rows in flow so the last row and the container shrink together.
function measure(row) {
  row.inert = true
  row.style.setProperty('--row-height', row.offsetHeight + 'px')
}
</script>

<template>
  <TransitionGroup name="feedback-row" tag="div" @before-leave="measure">
    <slot />
  </TransitionGroup>
</template>
