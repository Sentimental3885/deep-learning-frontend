<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { dismissDialog } from './motion'
import { X } from 'lucide-vue-next'
const props = defineProps({ title: String, locked: Boolean })
const emit = defineEmits(['close'])
const dialog = ref()
onMounted(() => dialog.value.showModal())
onBeforeUnmount(() => dialog.value.close())
function dismiss() {
  if (!props.locked) dismissDialog(dialog.value, () => emit('close'))
}
</script>
<template>
  <dialog ref="dialog" class="modal" :aria-label="title" @cancel.prevent="dismiss" @click.self="dismiss">
    <div class="modal-body">
      <div class="split modal-head"><h2>{{ title }}</h2><button class="icon-button" aria-label="关闭" :disabled="locked" @click="dismiss"><X :size="20"/></button></div>
      <slot />
    </div>
  </dialog>
</template>
