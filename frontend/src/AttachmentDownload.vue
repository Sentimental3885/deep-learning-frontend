<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { Check, Download, FileText } from 'lucide-vue-next'
import { downloadFile } from './api'

const props = defineProps({ file: { type: Object, required: true }, context: String, recordId: Number })
const name = computed(() => props.file.filename ?? props.file.originalFilename ?? '附件')
const feedback = ref(null)
let hideTimer
let mounted = true

async function download() {
  if (feedback.value?.stage === 'receiving') return
  clearTimeout(hideTimer)
  feedback.value = { stage: 'receiving', progress: null }
  try {
    const stage = await downloadFile(props.file, props.context, props.recordId, progress => {
      if (mounted) feedback.value.progress = progress
    })
    if (!mounted) return
    feedback.value = { stage, progress: stage === 'ready' ? 100 : null }
    hideTimer = setTimeout(() => { feedback.value = null }, 4600)
  } catch (error) {
    if (mounted) feedback.value = { stage: 'failed', message: error.message || '请重试。' }
  }
}

onUnmounted(() => {
  mounted = false
  clearTimeout(hideTimer)
})
</script>
<template>
  <div class="attachment-download">
    <button class="button" type="button" :disabled="feedback?.stage === 'receiving'" @click="download">
      <Download :size="16" aria-hidden="true"/>下载
    </button>
    <div v-if="feedback?.stage === 'failed'" class="download-error error" role="alert">下载失败。{{ feedback.message }}</div>
    <div v-else-if="feedback" class="download-feedback" :data-stage="feedback.stage">
      <div class="download-visual" aria-hidden="true">
        <div class="download-ring" :class="{ indeterminate: feedback.progress == null && feedback.stage === 'receiving' }" :style="{ '--download-progress': (feedback.progress ?? 0) + '%' }"/>
        <span v-if="feedback.stage === 'receiving'" class="download-center"><Download :size="19"/></span>
        <template v-else>
          <span class="download-landing">
            <span class="download-canopy"/><span class="download-ropes"/>
            <span class="download-paper"><FileText :size="18"/></span>
          </span>
          <span class="download-center download-check"><Check v-if="feedback.stage === 'ready'" :size="22"/><Download v-else :size="19"/></span>
        </template>
      </div>
      <div class="download-label" role="status">
        <strong>{{ feedback.stage === 'ready' ? '已发起下载' : feedback.stage === 'browser' ? '已交给浏览器下载' : '正在下载…' }}</strong>
        <small>{{ name }}</small>
      </div>
      <span v-if="feedback.progress != null && feedback.stage === 'receiving'" class="download-percentage">{{ feedback.progress }}%</span>
    </div>
  </div>
</template>
