<script setup>
import { Eye, FileText } from 'lucide-vue-next'
import AttachmentDownload from './AttachmentDownload.vue'
import { openFile } from './api'
import { sizeLabel, useAction } from './shared'

defineProps({ files: Array, context: String, recordId: Number, compact: Boolean })
const { saving, actionError, run } = useAction()
const filename = file => file.filename ?? file.originalFilename ?? '附件'
const previewable = file => /^(application\/pdf|image\/(png|jpeg|gif|webp|bmp))$/i.test(file.mimeType ?? '') || /\.(pdf|png|jpe?g|gif|webp|bmp)$/i.test(filename(file))
function metadata(file) {
  const type = filename(file).match(/\.([a-z\d]{1,8})$/i)?.[1]?.toUpperCase()
  return [type, sizeLabel(file.fileSize)].filter(Boolean).join(' · ')
}
</script>
<template>
  <div v-for="file in files || []" :key="file.uploadId ?? file.id" class="line split" :class="{ 'material-file': compact }">
    <span class="attachment-name">
      <FileText :size="17" aria-hidden="true"/>
      <span>{{ filename(file) }}<small v-if="compact && metadata(file)">{{ metadata(file) }}</small></span>
    </span>
    <div class="toolbar attachment-actions">
      <button v-if="!compact && previewable(file)" class="button" type="button" :disabled="saving" @click="run(() => openFile(file, context, recordId, true))"><Eye :size="16"/>预览</button>
      <AttachmentDownload :file="file" :context="context" :record-id="recordId"/>
      <slot name="actions" :file="file"/>
    </div>
  </div>
  <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
</template>
