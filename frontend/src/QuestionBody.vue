<script setup>
import { ref } from 'vue'
import CourseReader from './CourseReader.vue'
import AttachmentDownload from './AttachmentDownload.vue'
defineProps({question:Object})
const index=ref(null)
</script>
<template>
  <p class="prewrap">{{ question.description }}</p>
  <div v-for="(file,i) in question.attachments" :key="file.uploadId" class="split line">
    <button class="text-button" @click="index=i">{{ file.filename || file.originalFilename }} · 查看</button>
    <AttachmentDownload :file="file" context="QUESTION" :record-id="Number(question.id)"/>
  </div>
  <section>
    <strong>老师回复</strong>
    <p class="prewrap">{{ question.reply?.content ?? question.reply ?? '等待老师回复' }}</p>
  </section>
  <Modal v-if="index!==null" title="提问附件" class="course-reader" @close="index=null">
    <CourseReader :files="question.attachments" :initial="index" context="QUESTION" :record-id="Number(question.id)"/>
  </Modal>
</template>
<style scoped>
section{background:white;padding:13px;border-radius:8px;border-left:3px solid #ab94c4;color:#504069}
.text-button{overflow-wrap:anywhere;text-align:left}
</style>
