<script setup>
import { syncFrameMedia } from '../theme.js'
import { ref, watch } from 'vue'
import { session } from '../api'
const source = ref('')
const error = ref('')
const retry = ref(0)
watch([()=>session.account?.user?.userId,retry], async ([id],_,cleanup)=>{
  source.value=''
  error.value=''
  const controller=new AbortController()
  cleanup(()=>controller.abort())
  if (!session.account) return
  try {
    if (import.meta.env.VITE_READER_URL) {
      source.value=import.meta.env.VITE_READER_URL
      return
    }
    const profile=session.account.demo?'demo':id!=null?'student-'+id:''
    if(!profile) throw new Error()
    const response=await fetch('/__reader/start',{
      method:'POST',headers:{'X-Reader-Profile':encodeURIComponent(profile)},signal:controller.signal
    })
    if(!response.ok) throw new Error()
    const {port}=await response.json()
    if(!Number.isInteger(port)) throw new Error()
    if(!controller.signal.aborted) source.value='http://127.0.0.1:'+port+'/'
  } catch {
    if(!controller.signal.aborted) error.value='外刊服务暂时无法连接，请确认本地阅读服务已启动。'
  }
},{immediate:true})
</script>
<template>
  <iframe data-themed @load="syncFrameMedia($event.target)" v-if="source" :src="source" title="外刊学习助手" allow="fullscreen" />
  <div v-else class="state" role="status">
    {{ error || '正在打开书架…' }}
    <button v-if="error" class="button" @click="retry++">重新连接</button>
  </div>
</template>
<style scoped>
iframe { display:block; width:100%; height:calc(100dvh - var(--top)); border:0; background:#f8f5ed; }
</style>
