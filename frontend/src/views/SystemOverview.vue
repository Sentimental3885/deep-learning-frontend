<script setup>
import { computed } from 'vue'
import { overview } from '../dashboard/api'
import { timeLabel, useLoad } from '../shared'

const { data, busy, error, load } = useLoad(() => true, () => overview())
const metrics = [
  ['schoolCount', '入驻学校'], ['userCount', '用户总数'], ['offeringCount', '开课总数'],
  ['assignmentCount', '已发布作业'], ['submissionCount', '正式提交'], ['storageBytes', '有效文件容量'],
]
const storage = computed(() => {
  let size = data.value.storageBytes
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit++
  }
  return size.toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + ' ' + units[unit]
})
</script>
<template>
  <div class="page-head split">
    <h1>系统总览</h1>
    <button class="button" :disabled="busy" @click="load">刷新</button>
  </div>
  <LoadState :busy="busy" :error="error" @retry="load">
    <template v-if="data">
      <p class="muted">全平台 · 采集于 {{ timeLabel(data.collectedAtMs) }}</p>
      <dl>
        <div v-for="[key,label] in metrics" :key="key" class="card">
          <dt>{{ label }}</dt>
          <dd>{{ key === 'storageBytes' ? storage : data[key].toLocaleString('zh-CN') }}</dd>
          <small v-if="key === 'offeringCount'">涉及 {{ data.courseCount }} 门课程</small>
        </div>
      </dl>
    </template>
  </LoadState>
</template>
<style scoped>
dl { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px }
.card { padding:clamp(12px,2vw,24px); overflow-wrap:anywhere }
dt, small { color:var(--muted) }
dd { margin:8px 0; font-size:clamp(1.35rem,2.4vw,2rem); font-weight:700; font-variant-numeric:tabular-nums }
@media(max-width:680px) { dl { grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px } }
</style>
