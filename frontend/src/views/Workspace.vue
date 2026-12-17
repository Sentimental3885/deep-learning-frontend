<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, CalendarDays, KeyRound, Users, BookOpen, ClipboardList, MessageCircle, FileText } from 'lucide-vue-next'
import { get, put } from '../api'
import StaffNav from '../StaffNav.vue'
import AzhuMascot from '../AzhuMascot.vue'
import { courseColor, rows, teachersOf, timeLabel, useAction, useLoad } from '../shared'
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
    <div class="staff-title"><AzhuMascot full/><h1>教学工作台</h1></div>
    <label class="term-control"><CalendarDays :size="18"/>学期
      <select v-model="termId" aria-label="学期">
        <option v-if="!terms.data.value.length" disabled value="">暂无学期</option>
        <option v-for="term in terms.data.value" :key="term.id" :value="term.id">{{ term.name }}</option>
      </select>
    </label>
  </div>
  <RouterLink v-else class="back" :to="{ path:'/teacher', query:{ term:route.query.term } }">← 返回授课课程</RouterLink>
  <LoadState :busy="terms.busy.value || list.busy.value" :error="terms.error.value || list.error.value"
    :empty="!id && !rows(list.data.value).length" message="本学期暂无授课课程" @retry="terms.error.value ? terms.load() : list.load()">
    <template v-if="!id">
      <h2 class="course-count">我的授课课程 <small>共 {{ list.data.value.total ?? rows(list.data.value).length }} 门</small></h2>
      <div class="teaching-grid">
        <article v-for="item in rows(list.data.value)" :key="item.id" class="teaching-book" :class="courseColor(item.id)">
          <RouterLink class="book-cover" :to="link(item,'assignments')">
            <span class="split"><BookOpen :size="24"/><ArrowUpRight :size="20"/></span>
            <h3>{{ item.courseName }}</h3>
            <p>{{ teachersOf(item) }}</p>
          </RouterLink>
          <nav :aria-label="item.courseName">
            <RouterLink v-for="[key,label,icon] in sections.slice(0,3)" :key="key" :to="link(item,key)">
              <component :is="icon" :size="16"/>{{ label }}
            </RouterLink>
          </nav>
        </article>
      </div>
      <Pager v-model:page="page" :result="list.data.value"/>
    </template>
    <template v-else-if="list.data.value">
      <div class="page-head split course-head">
        <div><h1>{{ list.data.value.courseName }}</h1><small>{{ list.data.value.termName }} · {{ teachersOf(list.data.value) }}</small></div>
        <div class="toolbar">
          <button class="button" @click="openCode"><KeyRound :size="16"/>课程码</button>
          <button class="button" @click="tool='schedule'"><CalendarDays :size="16"/>排课</button>
          <button class="button" @click="tool='enrollments'"><Users :size="16"/>选课名单</button>
        </div>
      </div>
      <div class="staff-layout">
        <StaffNav title="课程管理" :sections="sections" :active="section[0]" :link="key => link(list.data.value, key)"/>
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
