<script setup>
defineProps({ result: Object, page: Number })
defineEmits(['update:page'])
</script>
<template>
  <nav aria-label="分页" v-if="result?.total > result?.size" class="pager">
    <button type="button" class="button" :disabled="page <= 1" @click="$emit('update:page', page - 1)">上一页</button>
    <span aria-live="polite">第 {{ page }} / {{ Math.ceil(result.total / result.size) }} 页 · 共 {{ result.total }} 条</span>
    <button type="button" class="button" :disabled="page * result.size >= result.total" @click="$emit('update:page', page + 1)">下一页</button>
  </nav>
</template>
