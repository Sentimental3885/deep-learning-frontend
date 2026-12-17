<script setup>
import { computed, ref, watch } from 'vue'
import { fileDownloadInfo } from './api'
import SlidePreview from './SlidePreview.vue'
import AttachmentDownload from './AttachmentDownload.vue'

const props = defineProps({ files: Array, context: String, recordId: Number, initial: {type:Number,default:0} })
const selected = ref(props.initial)
const file = computed(()=>props.files[selected.value])
const name = item => item.filename || item.originalFilename || '附件'
const src = ref('')
const kind = ref('')
const message = ref('')
const loading = ref(false)
const retry = ref(0)

const deck = ref(null)
const text = ref('')

async function docxText(blob) {
  const {default: Zip} = await import('jszip')
  const zip = await Zip.loadAsync(blob)
  const xml = await zip.file('word/document.xml').async('string')
  if (xml.length > 12000000) throw new Error()
  const doc = new DOMParser().parseFromString(xml,'application/xml')
  return Array.from(doc.getElementsByTagNameNS('*','p'), node =>
    Array.from(node.getElementsByTagNameNS('*','t'), t=>t.textContent).join('')).filter(Boolean).join('\n\n') || '文档没有可提取的文字。'
}

watch([file,retry], async ([item],_,cleanup)=>{
  let active = true
  const controller = new AbortController()
  const urls = []
  cleanup(()=>{ active=false; controller.abort(); urls.forEach(url=>URL.revokeObjectURL(url)) })
  src.value = message.value = ''
  deck.value = null
  text.value = ''
  const ext = name(item).split('.').pop().toLowerCase()
  const type = item.mimeType || ''
  kind.value = /^(png|jpe?g|gif|webp|bmp)$/.test(ext) || /^image\/(png|jpeg|gif|webp|bmp)$/.test(type) ? 'image'
    : ext === 'pdf' || type === 'application/pdf' ? 'pdf' : ext
  if (!['image','pdf','docx','pptx','txt','md','csv'].includes(kind.value)) {
    loading.value = false
    message.value = '该格式请下载后用对应软件打开。'
    return
  }
  loading.value = true
  try {
    const {url} = await fileDownloadInfo(item,props.context,props.recordId,true)
    if (!active) { if(url.protocol==='blob:') URL.revokeObjectURL(url.href); return }
    if (url.protocol==='blob:') urls.push(url.href)
    if (kind.value === 'image') { src.value=url.href; return }
    const signal = controller.signal
    const response = import.meta.env.DEV && url.origin === import.meta.env.STORAGE_ORIGIN && url.searchParams.has('X-Amz-Signature')
      ? await fetch('/__material', {
          method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.href }),
        })
      : await fetch(url,{ signal })
    if (!response.ok) throw new Error()
    const blob = await response.blob()
    if (!active) return
    if (kind.value === 'pptx') {
      deck.value = blob
    } else if (kind.value==='pdf') {
      src.value = URL.createObjectURL(blob.slice(0,blob.size,'application/pdf'))
      urls.push(src.value)
    } else {
      const result = ext === 'docx' ? await docxText(blob) : await blob.slice(0,500000).text()
      if (active) text.value=result
    }
  } catch {
    if (active) message.value='暂时无法预览，请重试或下载原文件。'
  } finally { if(active) loading.value=false }
},{immediate:true})
</script>
<template>
  <div class="split reader-bar">
    <select v-if="files.length>1" v-model="selected" aria-label="切换附件">
      <option v-for="(f,i) in files" :key="i" :value="i">{{ name(f) }}</option>
    </select>
    <strong v-else>{{ name(file) }}</strong>
    <AttachmentDownload :key="selected" :file="file" :context="context" :record-id="recordId"/>
  </div>
  <p v-if="loading" role="status">正在读取文件…</p>
  <p v-else-if="message" class="muted">{{ message }} <button class="text-button" @click="retry++">重试</button></p>
  <img v-else-if="kind==='image'" :src="src" :alt="name(file)" @error="message='图片加载失败。'">
  <iframe v-else-if="kind==='pdf'" :src="src" :title="name(file)"/>
  <SlidePreview v-else-if="deck" :file="deck"/>
  <template v-else>
    <small>{{ kind==='docx' ? '文字预览 · 图片和排版请查看原文件' : '文本预览 · 最多显示前 500 KB' }}</small>
    <article class="prewrap">{{ text }}</article>
  </template>
</template>
<style scoped>
.reader-bar {flex-wrap:wrap;overflow-wrap:anywhere}
.reader-bar select {max-width:70%}
iframe,img {width:100%;max-height:60vh;object-fit:contain;border:0}
iframe {height:60vh}
article {background:#f6f8f4;border:1px solid #dee6db;border-radius:12px;padding:clamp(16px,4vw,36px);line-height:1.75;max-height:52vh;overflow:auto}
</style>
