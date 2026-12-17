<script setup>
import { onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
defineProps({ title: String, locked: Boolean })
const emit = defineEmits(['close'])
const dialog = ref()
onMounted(() => dialog.value.showModal())
</script>
<template>
  <dialog ref="dialog" class="modal" :aria-label="title" @cancel.prevent="!locked && emit('close')" @click.self="!locked && emit('close')">
    <div class="modal-body">
      <div class="split modal-head"><h2>{{ title }}</h2><button class="icon-button" aria-label="关闭" :disabled="locked" @click="emit('close')"><X :size="20"/></button></div>
      <slot />
    </div>
  </dialog>
</template>
