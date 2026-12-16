<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookOpen, ClipboardList, MessageCircle, FileText } from 'lucide-vue-next'
import { get, put } from '../api'
import { rows, teachersOf, timeLabel, useAction, useLoad } from '../shared'
import OfferingTools from './OfferingTools.vue'
import TeachingContent from './TeachingContent.vue'
import Coursework from './Coursework.vue'

const route = useRoute()
const router = useRouter()
const sections = [
  ['assignments','作业与批改',ClipboardList],
  ['materials','教学资料',FileText],
  ['questions','课程答疑',MessageCircle],
  ['faqs','常见问题',BookOpen],
]
const section = computed(() => sections.find(([key]) => key === route.query.tab) ?? sections[0])
const id = computed(() => route.params.offeringId)
const base = computed(() => '/academic/offerings/' + id.value)
const page = ref(1)
const termId = ref('')
const terms = useLoad(() => true, async () => {
  const list = rows(await get('/academic/terms'))
  termId.value = (list.find(item => String(item.id) === route.query.term) ?? list.find(item => item.current) ?? list[0])?.id ?? ''
  return list
}, [])
watch(termId, () => { page.value = 1 })
const list = useLoad([termId, page, id], () => {
  if (id.value) return get(base.value)
  if (!termId.value) return null
  return get('/academic/my-offerings', { termId: termId.value, page: page.value, size: 20 })
})
function link(course, tab) {
  return { path: '/teacher/' + course.id, query: { term: course.termId, tab } }
}
const tool = ref('')
const expires = ref('')
const code = ref(null)
const { saving, run, actionError } = useAction()
function openCode() {
  actionError.value = ''
  expires.value = ''
  tool.value = 'code'
}
async function configure(enabled) {
  if (!window.confirm(enabled ? '生成新课程码后，原课程码将失效。确认生成？' : '确认停用课程码？')) return
  await run(async () => {
    const expiresAt = enabled && expires.value ? new Date(expires.value).toISOString() : null
    code.value = await put(base.value + '/join-code', { enabled, expiresAt })
  })
}
watch(id, () => {
  tool.value = ''
  code.value = null
})
</script>
<template>
  <div v-if="!id" class="page-head split">
    <h1>教学工作台</h1>
    <select v-model="termId" aria-label="学期">
      <option v-for="term in terms.data.value" :key="term.id" :value="term.id">{{ term.name }}</option>
    </select>
  </div>
  <RouterLink v-else class="back" :to="{ path:'/teacher', query:{ term:route.query.term } }">← 返回授课课程</RouterLink>
  <LoadState :busy="terms.busy.value || list.busy.value" :error="terms.error.value || list.error.value"
    :empty="!id && !rows(list.data.value).length" message="本学期暂无授课课程" @retry="terms.error.value ? terms.load() : list.load()">
    <template v-if="!id">
      <div class="staff-table"><table>
        <thead><tr><th>授课课程</th><th>授课教师</th><th>教学事务</th></tr></thead>
        <tbody><tr v-for="item in rows(list.data.value)" :key="item.id">
          <td><RouterLink :to="link(item,'assignments')">{{ item.courseName }}</RouterLink></td>
          <td>{{ teachersOf(item) }}</td>
          <td><div class="toolbar">
            <RouterLink v-for="[key,label] in sections.slice(0,3)" :key="key" class="text-button" :to="link(item,key)">{{ label }}</RouterLink>
          </div></td>
        </tr></tbody>
      </table></div>
      <Pager v-model:page="page" :result="list.data.value"/>
    </template>
    <template v-else-if="list.data.value">
      <div class="page-head split">
        <div><h1>{{ list.data.value.courseName }}</h1><small>{{ list.data.value.termName }} · {{ teachersOf(list.data.value) }}</small></div>
        <div class="toolbar">
          <button class="button" @click="openCode">课程码</button>
          <button class="button" @click="tool='schedule'">排课</button>
          <button class="button" @click="tool='enrollments'">选课名单</button>
        </div>
      </div>
      <div class="staff-layout">
        <nav class="staff-nav" aria-label="课程管理">
          <RouterLink v-for="[key,label,icon] in sections" :key="key" :to="link(list.data.value,key)" :class="{chosen:section[0]===key}">
            <component :is="icon" :size="18"/>{{ label }}
          </RouterLink>
        </nav>
        <section class="staff-content">
          <Coursework v-if="section[0]==='assignments'" :key="base" :base="base"/>
          <TeachingContent v-else :key="base+section[0]" :base="base" :kind="section[0]" :title="section[1]"/>
        </section>
      </div>
      <Modal v-if="tool==='code'" title="课程码" :locked="saving" @close="tool=''">
        <p v-if="code" role="status">{{ code.enabled ? code.joinCode : '课程码已停用' }}
          <small v-if="code.enabled">{{ code.expiresAt ? timeLabel(code.expiresAt) + ' 到期' : '长期有效' }}</small>
        </p>
        <form class="form" @submit.prevent="configure(true)">
          <label>到期时间（留空长期有效）<input v-model="expires" type="datetime-local"></label>
          <p v-if="actionError" class="error">{{ actionError }}</p>
          <div class="split">
            <button type="button" class="button" :disabled="saving" @click="configure(false)">停用课程码</button>
            <button class="button primary" :disabled="saving">生成新课程码</button>
          </div>
        </form>
      </Modal>
      <OfferingTools v-else-if="tool" :tab="tool" :offering="list.data.value" @close="tool=''"/>
    </template>
  </LoadState>
</template>
