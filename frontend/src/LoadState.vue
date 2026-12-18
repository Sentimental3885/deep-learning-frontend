<script setup>
import { Inbox, LoaderCircle, CircleAlert } from 'lucide-vue-next'
defineProps({ retain: Boolean, skeleton: String, busy: Boolean, error: String, empty: Boolean, message: { type: String, default: '暂无内容' } })
defineEmits(['retry'])
</script>
<template>
  <div v-if="busy && !retain && skeleton" class="load-placeholder" :class="skeleton" role="status">
    <span class="sr-only">正在加载…</span>
    <div v-for="row in 3" :key="row" aria-hidden="true"></div>
  </div>
  <p v-else-if="busy && !retain" class="state load-pending" role="status"><LoaderCircle class="state-spinner" aria-hidden="true"/>正在加载…</p>
  <div v-else-if="error" class="state" role="alert"><CircleAlert aria-hidden="true"/><p>{{ error }}</p><button type="button" class="button" @click="$emit('retry')">重试</button></div>
  <p v-else-if="empty" class="state"><Inbox aria-hidden="true"/>{{ message }}</p>
  <div v-else-if="retain" class="load-region" :aria-busy="busy">
    <span v-if="busy" role="status" class="sr-only">正在更新…</span>
    <div :inert="busy"><slot /></div>
  </div>
  <slot v-else />
</template>
