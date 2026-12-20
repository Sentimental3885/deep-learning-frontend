<script setup>
import { timeLabel } from '../shared'
defineProps({ title:String, state:Object })
</script>
<template>
  <section class="card report">
    <header class="split">
      <h2>{{ title }}</h2>
      <small v-if="state.data.value && !state.busy.value">采集于 {{ timeLabel(state.data.value.collectedAtMs) }}</small>
    </header>
    <slot name="tools"/>
    <LoadState :busy="state.busy.value" :error="state.error.value" @retry="state.load">
      <slot v-if="state.data.value" :result="state.data.value"/>
    </LoadState>
  </section>
</template>
