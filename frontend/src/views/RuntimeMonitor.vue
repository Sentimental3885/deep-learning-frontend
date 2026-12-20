<script setup>
import { computed } from 'vue'
import { runtime } from '../dashboard/api'
import DashboardChart from '../dashboard/DashboardChart.vue'
import { timeLabel, useLoad, timezone } from '../shared'

const { data, busy, error, load } = useLoad(() => true, runtime)
const clock = new Intl.DateTimeFormat('zh-CN', { timeZone:timezone, hour:'2-digit', minute:'2-digit' })
const option = computed(() => {
  const minutes = data.value.requests.minutes
  return {
    grid: { top:20, bottom:36, left:48, right:28 },
    xAxis: { type:'category', data:minutes.map(item => clock.format(item.minuteStartMs)), axisLabel:{ color:'inherit' } },
    yAxis: { type:'value', minInterval:1, axisLabel:{ color:'inherit' } },
    series: [{ name:'请求量', type:'line', showSymbol:false, data:minutes.map(item => item.requestCount) }],
  }
})
</script>
<template>
  <div class="page-head split">
    <h1>运行监控</h1>
    <button class="button" :disabled="busy" @click="load">刷新</button>
  </div>
  <LoadState :busy="busy" :error="error" @retry="load">
    <section v-if="data" class="card">
      <h2>API 请求量 · {{ data.requests.requestCount }} 次</h2>
      <p class="muted">当前实例 · {{ timeLabel(data.requests.windowStartMs) }} 至 {{ timeLabel(data.requests.windowEndMs) }}</p>
      <DashboardChart v-if="data.requests.minutes.length" :option="option" label="当前实例每分钟 API 请求量"/>
      <p v-else>暂无请求采样</p>
    </section>
  </LoadState>
</template>
<style scoped>
.card { padding:20px }
</style>
