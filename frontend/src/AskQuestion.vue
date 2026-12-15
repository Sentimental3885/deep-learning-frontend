<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { Paperclip, X } from 'lucide-vue-next'
import { post, session, upload, removeDraft } from './api'
import { sizeLabel, useAction } from './shared'
const props = defineProps({base:String})
const emit = defineEmits(['published','close'])
const title = ref('')
const description = ref('')
const files = ref([])
const picker = ref()
const allowFiles = computed(()=>session.account?.demo || import.meta.env.VITE_QUESTION_ATTACHMENTS==='true')
const {saving,actionError,run}=useAction()
const accept='.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.png,.jpg,.jpeg,.gif,.webp,.bmp'
const status=ref('')
const controller=new AbortController()
let published=false
function add(list) {
  if(!allowFiles.value || saving.value) return
  actionError.value=''
  for(const file of list) {
    if(files.value.length>=3){actionError.value='最多添加 3 个附件。';break}
    if(!file.size || file.size>20*1024*1024 || !accept.split(',').includes(file.name.slice(file.name.lastIndexOf('.')).toLowerCase())){
      actionError.value='无法添加「'+file.name+'」，请检查格式和大小。'
      continue
    }
    files.value.push({file,url:/^image\/(png|jpeg|webp|gif|bmp)$/i.test(file.type)?URL.createObjectURL(file):''})
  }
}
function release(item){
  if(item.url) URL.revokeObjectURL(item.url)
  if(!published && item.id) removeDraft(item.id).catch(()=>{})
}
onBeforeUnmount(()=>{ controller.abort();files.value.forEach(release) })
function submit(){
  run(async()=>{
    const payload={title:title.value.trim(),description:description.value.trim()}
    if(!payload.title || !payload.description) throw new Error('请填写问题标题和描述。')
    for(const item of files.value){
      if(item.id) continue
      status.value='上传中 · '+item.file.name
      item.id=await upload(item.file,controller.signal,(_,p)=>{if(p!=null) status.value='正在上传 '+p+'%'})
      controller.signal.throwIfAborted()
    }
    if(files.value.length) payload.uploadIds=[...new Set(files.value.map(f=>f.id))]
    status.value='正在发布…'
    const record=await post(props.base+'/questions',payload)
    published=true
    emit('published',record.id)
  })
}
</script>
<template>
  <Modal title="发布课程提问" :locked="saving" @close="emit('close')">
    <form class="form" @submit.prevent="submit" @paste="add($event.clipboardData.files)">
      <label>问题标题<input v-model="title" :disabled="saving" placeholder="用一句话概括你的疑问" required></label>
      <label>问题描述<textarea v-model="description" :disabled="saving" rows="5" placeholder="在哪一页遇到问题？试过哪些方法？" required /></label>
      <template v-if="allowFiles">
        <input ref="picker" hidden type="file" multiple :accept="accept" @change="add($event.target.files); $event.target.value=''">
        <button type="button" class="pick" :disabled="saving || files.length>=3" @click="picker.click()" @dragover.prevent @drop.prevent="add($event.dataTransfer.files)">
          <Paperclip :size="17"/> 点击、拖入或粘贴附件（{{ files.length }}/3）
          <small>图片、PDF、Office、ZIP，每个不超过 20 MB</small>
        </button>
        <div v-for="(item,i) in files" :key="i" class="split">
          <img v-if="item.url" :src="item.url" alt="图片预览">
          <span>{{ item.file.name }}　<small>{{ sizeLabel(item.file.size) }}</small></span>
          <button class="icon-button" type="button" :disabled="saving" :aria-label="'移除 '+item.file.name" @click="release(files.splice(i,1)[0])"><X :size="16"/></button>
        </div>
      </template>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :disabled="saving">{{ saving ? status : '发布提问' }}</button>
    </form>
  </Modal>
</template>
<style scoped>
.pick {border:1px dashed #aa97c5;background:#faf8fe;padding:18px;border-radius:12px;color:#594576}
small {display:block;margin-top:5px}
img {width:64px;height:56px;object-fit:cover;border-radius:6px}
span {flex:1;overflow-wrap:anywhere}
</style>
