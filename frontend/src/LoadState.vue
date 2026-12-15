<script setup>
defineProps({ busy: Boolean, error: String, empty: Boolean, message: { type: String, default: '暂无内容' } })
defineEmits(['retry'])
</script>
<template>
  <p v-if="busy" class="state" role="status">正在加载…</p>
  <div v-else-if="error" class="state" role="alert"><p>{{ error }}</p><button type="button" class="button" @click="$emit('retry')">重试</button></div>
  <p v-else-if="empty" class="state">{{ message }}</p>
  <slot v-else />
</template>
