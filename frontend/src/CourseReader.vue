<script setup>
import { computed, ref, watch } from 'vue'
import { fileDownloadInfo } from './api'
import AttachmentDownload from './AttachmentDownload.vue'

const props = defineProps({ files: Array, context: String, recordId: Number, initial: {type:Number,default:0} })
const selected = ref(props.initial)
const file = computed(()=>props.files[selected.value])
const name = item => item.filename || item.originalFilename || '附件'
const src = ref('')
const pages = ref([])
const slide = ref(0)
const kind = ref('')
const message = ref('')
const loading = ref(false)
const retry = ref(0)

async function officePages(blob, extension) {
  const {default: Zip} = await import('jszip')
  const zip = await Zip.loadAsync(blob)
  const paths = extension === 'docx' ? ['word/document.xml'] :
    Object.keys(zip.files).filter(p=>/^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  const output = []
  let length = 0
  for (const path of paths.slice(0,150)) {
    const xml = await zip.file(path).async('string')
    length += xml.length
    if (length > 12000000) throw new Error()
    const doc = new DOMParser().parseFromString(xml,'application/xml')
    const paragraphs = Array.from(doc.getElementsByTagNameNS('*','p'), node =>
      Array.from(node.getElementsByTagNameNS('*','t'), t=>t.textContent).join('')).filter(Boolean)
    output.push(paragraphs.join('\n\n') || '本页没有可提取的文字，请下载查看原图。')
  }
  if (!output.length) throw new Error()
  return output
}

watch([file,retry], async ([item],_,cleanup)=>{
  let active = true
  const controller = new AbortController()
  const urls = []
  cleanup(()=>{ active=false; controller.abort(); urls.forEach(url=>URL.revokeObjectURL(url)) })
  src.value = message.value = ''
  pages.value = []
  slide.value = 0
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
    const response = await fetch(url,{signal:controller.signal})
    if (!response.ok) throw new Error()
    const blob = await response.blob()
    if (!active) return
    if (kind.value==='pdf') {
      src.value = URL.createObjectURL(blob.slice(0,blob.size,'application/pdf'))
      urls.push(src.value)
    } else {
      const result = ['pptx','docx'].includes(ext) ? await officePages(blob,ext) : [await blob.slice(0,500000).text()]
      if (active) pages.value=result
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
  <template v-else>
    <small v-if="['pptx','docx'].includes(kind)">文字预览 · 图片和排版请查看原文件{{ pages.length===150?'（最多预览 150 页）':'' }}</small>
    <small v-else>文本预览 · 最多显示前 500 KB</small>
    <article class="prewrap" :class="{slide:kind==='pptx'}">{{ pages[slide] }}</article>
    <div v-if="pages.length>1" class="split">
      <button class="button" :disabled="!slide" @click="slide--">上一页</button>
      <span aria-live="polite">{{ slide+1 }} / {{ pages.length }}</span>
      <button class="button" :disabled="slide===pages.length-1" @click="slide++">下一页</button>
    </div>
  </template>
</template>
<style scoped>
.reader-bar {flex-wrap:wrap;overflow-wrap:anywhere}
.reader-bar select {max-width:70%}
iframe,img {width:100%;max-height:60vh;object-fit:contain;border:0}
iframe {height:60vh}
article {background:#f6f8f4;border:1px solid #dee6db;border-radius:12px;padding:clamp(16px,4vw,36px);line-height:1.75;max-height:52vh;overflow:auto}
.slide {min-height:245px;background:linear-gradient(120deg,#eff5ec,#fafbf7);border-left:5px solid #699064}
.slide::first-line {font-size:1.28rem;font-weight:700;color:#33573d}
</style>
