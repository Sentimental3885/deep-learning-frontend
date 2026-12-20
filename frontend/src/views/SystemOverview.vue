<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useLoad, today, shiftDay } from '../shared'
import { overview, distributions, resources, trends, runtime } from '../dashboard/api'
import Panel from '../dashboard/Panel.vue'
import BusinessTrend from '../dashboard/BusinessTrend.vue'
import Breakdown from '../dashboard/Breakdown.vue'
import SchoolRanking from '../dashboard/SchoolRanking.vue'
import '../dashboard/dashboard.css'

const route = useRoute()
const router = useRouter()
const refresh = ref(0)
const search = ref('')
const schoolId = computed(() => {
  const id = Number(route.query.schoolId)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
})
const days = computed(() => [30,90].includes(Number(route.query.days)) ? Number(route.query.days) : 7)
function filter(change) {
  router.push({ query:{ ...route.query, ...change } })
}
function select(id) {
  search.value = ''
  filter({ schoolId:id || undefined })
}
const directory = useLoad(refresh, () => api('/auth/schools',{ public:true }), [])
const matches = computed(() => directory.data.value.filter(s =>
  s.id===schoolId.value || s.schoolName.toLowerCase().includes(search.value.trim().toLowerCase())))
const scoped = load => useLoad([schoolId,refresh], () => load(schoolId.value))
const summary = scoped(overview)
const groups = scoped(distributions)
const usage = scoped(resources)
const health = useLoad(refresh,runtime)
const trend = useLoad([schoolId,days,refresh], () => {
  const endDate = today()
  return trends({ schoolId:schoolId.value, startDate:shiftDay(endDate,1-days.value), endDate })
})
const metrics = computed(() => [
  schoolId.value ? ['courseCount','课程总数'] : ['schoolCount','入驻学校'],
  ['userCount','用户总数'], ['offeringCount','开课总数'], ['assignmentCount','已发布作业'],
  ['submissionCount','正式提交'], ['storageBytes','有效文件容量'],
])
const statuses = { UP:'正常', DOWN:'异常', TIMEOUT:'超时' }
function capacity(size) {
  const units = ['B','KB','MB','GB','TB']
  let i = 0
  while (size>=1024 && i<4) { i++; size/=1024 }
  return size.toLocaleString('zh-CN',{ maximumFractionDigits:1 })+' '+units[i]
}
function rate(items, keys) {
  const sum = list => list.reduce((n,item) => n+item.count,0)
  const total = sum(items)
  return total ? (100*sum(items.filter(x => keys.includes(x.metric)))/total).toFixed(1)+'%' : '—'
}
</script>
<template>
  <div class="dashboard">
    <div class="page-head split">
      <h1>系统总览</h1>
      <button class="button" @click="refresh++">刷新</button>
    </div>
    <div class="filters">
      <input v-model="search" type="search" aria-label="搜索学校" placeholder="搜索学校名称">
      <select aria-label="统计范围" :value="schoolId || ''" @change="select($event.target.value)">
        <option value="">全部学校</option>
        <option v-if="schoolId && !matches.some(s=>s.id===schoolId)" :value="schoolId">学校 #{{ schoolId }}</option>
        <option v-for="s in matches" :key="s.id" :value="s.id">{{ s.schoolName }}</option>
      </select>
      <button v-if="schoolId" class="text-button" @click="select()">恢复全平台</button>
      <button v-if="directory.error.value" class="text-button" @click="directory.load">学校目录加载失败，重试</button>
    </div>
    <Panel title="核心指标" :state="summary" v-slot="{result}">
      <div class="metrics">
        <div v-for="[key,label] in metrics" :key="key">
          {{ label }}<strong>{{ key==='storageBytes' ? capacity(result[key]) : result[key].toLocaleString('zh-CN') }}</strong>
          <small v-if="key==='offeringCount'">涉及 {{ result.courseCount }} 门课程</small>
        </div>
      </div>
    </Panel>
    <div class="reports">
      <Panel title="业务增长趋势" :state="trend">
        <template #tools>
          <div class="choices">
            <button v-for="n in [7,30,90]" :key="n" :aria-pressed="days===n" @click="filter({days:n})">近 {{ n }} 天</button>
          </div>
        </template>
        <template #default="{result}"><BusinessTrend :points="result.points"/></template>
      </Panel>
      <Panel title="用户构成" :state="groups" v-slot="{result}">
        <Breakdown title="角色" :items="result.userRoles" ring/>
        <Breakdown title="账号状态" :items="result.accountStatuses"/>
      </Panel>
      <SchoolRanking :refresh="refresh" :selected="schoolId" @select="select"/>
      <Panel title="作业处理" :state="groups" v-slot="{result}">
        <strong>批改完成率 {{ rate(result.gradingStatuses,['GRADED_UNPUBLISHED','PUBLISHED']) }}</strong>
        <Breakdown title="批改状态" :items="result.gradingStatuses"/>
        <Breakdown title="已发布作业" :items="result.assignmentTypes"/>
        <Breakdown title="正式提交" :items="result.submissionTypes"/>
        <small>仅统计正式提交，小组按组计数。</small>
      </Panel>
    </div>
    <div class="reports equal">
      <Panel title="文件资源" :state="usage" v-slot="{result}">
        <strong>{{ capacity(result.storageBytes) }} · {{ result.assetCount }} 个去重资产</strong>
        <Breakdown title="有效上传" :items="result.fileTypes" bars/>
        <small>按上传记录分类，跨校共享资产在各校分别计入容量。</small>
      </Panel>
      <Panel title="AI 使用" :state="usage" v-slot="{result}">
        <strong>完成占比 {{ rate(result.aiStatuses,['COMPLETED']) }}</strong>
        <Breakdown title="对话轮次" :items="result.aiStatuses" ring/>
      </Panel>
    </div>
    <Panel title="运行状态 · 当前实例" :state="health" v-slot="{result}">
      <div class="split">
        <span v-for="key in ['mysql','redis']" :key="key" :class="{error:result[key]?.status!=='UP'}">
          {{ key==='mysql'?'MySQL':'Redis' }} · {{ statuses[result[key]?.status] || '不可用' }}
        </span>
        <RouterLink to="/super-admin/runtime">查看运行监控 →</RouterLink>
      </div>
    </Panel>
  </div>
</template>
