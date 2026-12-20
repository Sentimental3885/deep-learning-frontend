<script setup>
import { computed } from 'vue'
import { Activity, Timer, Server, RefreshCw } from 'lucide-vue-next'
import DashboardChart from '../dashboard/DashboardChart.vue'
import { useRuntime } from '../dashboard/useRuntime'
import { timezone, sizeLabel, timeLabel } from '../shared'

const { data, busy, error, seconds, load } = useRuntime()
const requests = computed(() => data.value?.requests)
const dependencies = { mysql:'MySQL', redis:'Redis' }
const status = { UP:'正常', DOWN:'异常', TIMEOUT:'超时' }
const clock = new Intl.DateTimeFormat('zh-CN', { timeZone:timezone, hour:'2-digit', minute:'2-digit', second:'2-digit' })
const stamp = ms => Number.isFinite(ms) ? clock.format(ms) : '—'
const percent = n => Number.isFinite(n) ? (100*n).toFixed(1)+'%' : '不可用'
const number = n => Number.isFinite(n) ? n.toLocaleString('zh-CN',{maximumFractionDigits:2}) : '—'
function uptime(ms) {
  if (!Number.isFinite(ms)) return '—'
  const s = Math.floor(ms/1000)
  return s < 60 ? s+' 秒' : Math.floor(s/86400)+' 天 '+Math.floor(s/3600)%24+' 时 '+Math.floor(s/60)%60+' 分'
}
const gauges = computed(() => {
  const d = data.value
  return [
    { title:'JVM 堆内存', ratio:d.heapMaxBytes>0 ? d.heapUsedBytes/d.heapMaxBytes : null, color:'#5084dc' },
    { title:'进程 CPU', ratio:d.processCpuUsage, color:'#22a492' },
  ]
})
const charts = computed(() => {
  const minutes = requests.value.minutes
  const axisLabel = { color:'#8492aa', hideOverlap:true }
  function line(name,key,color) {
    return { name, type:'line', color, showSymbol:minutes.length===1, symbolSize:6,
      data:minutes.map(m => m[key]), lineStyle:{width:2.5} }
  }
  return [
    { title:'每分钟请求量', unit:'次', series:[
      line('全部请求','requestCount','#5485dc'), line('4xx','clientErrorCount','#db9436'),
      line('5xx','serverErrorCount','#dc556b'),
    ] },
    { title:'平均响应时间', unit:'ms', series:[line('平均耗时','averageDurationMs','#1ba491')] },
  ].map(({ title, unit, series }) => ({
    title, series, option:{
      animation:false, series,
      grid:{ top:34, bottom:32, left:52, right:18 },
      xAxis:{ type:'category', axisLabel, data:minutes.map(m => stamp(m.minuteStartMs).slice(0,5)) },
      yAxis:{ type:'value', name:unit, nameTextStyle:{color:'#8492aa'}, axisLabel,
        minInterval:unit==='次' ? 1 : 0, splitLine:{lineStyle:{color:'#8395ab33'}} },
    },
  }))
})
</script>

<template>
  <div class="monitor">
    <div class="page-head split">
      <h1>运行监控</h1>
      <div class="controls">
        <label>自动刷新
          <select v-model.number="seconds">
            <option v-for="n in [5,10,30,0]" :key="n" :value="n">{{ n ? n+' 秒' : '关闭' }}</option>
          </select>
        </label>
        <button class="button" :disabled="busy" @click="load"><RefreshCw :size="16"/>{{ busy ? '刷新中' : '刷新' }}</button>
      </div>
    </div>
    <LoadState v-if="!data" :busy="busy" :error="error" @retry="load"/>
    <template v-else>
      <p v-if="error" role="alert" class="error">刷新失败，以下为上次采集的数据，可能已过期。{{ error }}</p>
      <p class="muted">当前应用实例 · 采集于 {{ stamp(data.collectedAtMs) }}（北京时间）</p>
      <div class="tiles">
        <section class="card">
          <h2><Timer :size="18"/>服务运行时间</h2>
          <strong>{{ uptime(data.uptimeMs) }}</strong>
          <small>启动于 {{ timeLabel(data.startedAtMs) }}</small>
        </section>
        <section v-for="(g,i) in gauges" :key="g.title" class="card">
          <h2>{{ g.title }}</h2>
          <div class="gauge">
            <svg viewBox="0 0 120 68" aria-hidden="true">
              <path d="M 9 60 A 51 51 0 0 1 111 60" stroke="var(--line)"/>
              <path v-if="Number.isFinite(g.ratio)" d="M 9 60 A 51 51 0 0 1 111 60" pathLength="1"
                :stroke="g.color" :stroke-dasharray="Math.min(1,Math.max(0,g.ratio))+' 1'"/>
            </svg>
            <b>{{ percent(g.ratio) }}</b>
          </div>
          <small v-if="!i">已用 {{ sizeLabel(data.heapUsedBytes) }} / 上限 {{ sizeLabel(data.heapMaxBytes) || '未知' }}<br>已分配 {{ sizeLabel(data.heapCommittedBytes) }}</small>
          <small v-else>Java 进程使用率</small>
        </section>
        <section class="card">
          <h2><Server :size="18"/>服务依赖</h2>
          <div v-for="(name,key) in dependencies" :key="key" class="dependency">
            <div class="split">{{ name }}<b :data-health="data[key]?.status">{{ status[data[key]?.status] || '不可用' }}</b></div>
            <small>检测于 {{ stamp(data[key]?.checkedAtMs) }}</small>
          </div>
        </section>
      </div>
      <section class="card traffic">
        <h2><Activity :size="18"/>API 请求监控</h2>
        <p class="muted">{{ timeLabel(requests.windowStartMs) }} 至 {{ timeLabel(requests.windowEndMs) }} · 最近 60 分钟，重启后重新统计</p>
        <div class="tiles">
          <div>请求总量<strong>{{ number(requests.requestCount) }}</strong></div>
          <div>错误率<strong>{{ percent(requests.errorRate) }}</strong><small>含 4xx 和 5xx</small></div>
          <div>平均响应时间<strong>{{ number(requests.averageDurationMs) }} ms</strong></div>
          <div>服务端错误<strong>{{ number(requests.serverErrorCount) }}</strong><small>客户端错误 {{ number(requests.clientErrorCount) }}</small></div>
        </div>
      </section>
      <div v-if="requests.minutes.length" class="plots">
        <section v-for="chart in charts" :key="chart.title" class="card">
          <h2>{{ chart.title }}</h2>
          <div class="legend"><small v-for="s in chart.series" :key="s.name"><i :style="{background:s.color}"/>{{ s.name }}</small></div>
          <DashboardChart :option="chart.option" :label="chart.title"/>
        </section>
      </div>
      <p v-else>暂无请求采样</p>
    </template>
  </div>
</template>

<style scoped>
.monitor { container-type:inline-size; font-variant-numeric:tabular-nums }
.split,.controls,.legend,label,h2 { display:flex; align-items:center; flex-wrap:wrap; gap:10px }
select { width:auto }
.tiles,.plots { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-top:16px }
.plots { grid-template-columns:repeat(2,minmax(0,1fr)) }
.card { padding:clamp(14px,2cqw,24px); min-width:0; overflow-wrap:anywhere }
h2 { margin:0; font-size:1.04rem }
strong { display:block; margin:12px 0 6px; font-size:clamp(1.2rem,2.1cqw,1.55rem) }
small { color:var(--muted); line-height:1.6 }
.gauge { position:relative; width:min(116px,100%); margin:14px auto 8px; text-align:center }
.gauge svg { display:block; fill:none; stroke-width:10; stroke-linecap:round }
.gauge b { position:absolute; inset:auto 0 0; font-size:1.15rem }
.dependency,.legend,.traffic { margin-top:16px }
[data-health=UP] { color:var(--success) }
[data-health=DOWN] { color:var(--danger) }
[data-health=TIMEOUT] { color:var(--warning) }
.legend i { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:6px }
.traffic .tiles>div { padding:14px; border-radius:12px; background:var(--wash) }
@container (max-width:900px) {
  .tiles { grid-template-columns:repeat(2,minmax(0,1fr)) }
  .plots { grid-template-columns:1fr }
}
@container (max-width:480px) {
  .tiles { grid-template-columns:1fr }
  .traffic .tiles { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px }
  .traffic .tiles>div { padding:10px }
}
</style>
