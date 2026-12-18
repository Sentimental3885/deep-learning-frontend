<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, Plus } from 'lucide-vue-next'
import WeekButtons from '../WeekButtons.vue'
import { get, post } from '../api'
import { courseColor, coursePath, rows, teachersOf, thisWeek, weekDays, weekLabel, titleOf, useLoad, useAction } from '../shared'
const route = useRoute()
const router = useRouter()
const schedule = computed(() => route.path === '/timetable')
const termId = ref('')
const page = ref(1)
const week = ref(thisWeek())
const showJoin = ref(false)
const joinCode = ref('')
const notice = ref('')
const terms = useLoad(() => true, async () => {
  const list = rows(await get('/academic/terms'))
  termId.value = list.find(term => String(term.id) === route.query.term)?.id ?? list.find(term => term.current)?.id ?? list[0]?.id ?? ''
  return list
}, [])
watch(() => route.query.term, value => {
  const id = terms.data.value.find(term => String(term.id) === value)?.id
  if (id) termId.value = id
})
watch(termId, () => { page.value = 1 })
const { data, busy, error, load } = useLoad([termId, page, schedule, week], () => {
  if (!termId.value) return null
  return schedule.value
    ? get('/academic/my-timetable', { termId: termId.value, weekStart: week.value })
    : get('/academic/my-offerings', { termId: termId.value, page: page.value, size: 12 })
})
const { saving, actionError, run } = useAction()
const days = computed(() => weekDays(week.value).map((day, index) => {
  const entry = (data.value?.days || []).find(item => item.date === day.date || item.dayOfWeek === index + 1)
  return { ...day, slots: rows(entry?.slots ?? entry?.items ?? entry?.lessons ?? entry?.classes ?? entry?.entries ?? entry) }
}))
const periods = computed(() => Math.max(10, ...days.value.flatMap(day => day.slots.map(slot => slot.endSection || 0))))
const termQuery = computed(() => ({ term: String(termId.value) }))
const termMenu = ref(false)
const termTrigger = ref()
const selectedTerm = computed(() => terms.data.value.find(term => term.id === termId.value))
function closeTermMenu(restoreFocus = false) {
  termMenu.value = false
  if (restoreFocus) termTrigger.value?.focus()
}
function selectTerm(id) {
  closeTermMenu(true)
  router.replace({ path: route.path, query: { ...route.query, term: String(id) } })
}
function leaveTermPicker(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) closeTermMenu()
}
async function join() {
  const success = await run(async () => {
    const result = await post('/academic/enrollments', { joinCode: joinCode.value.trim() })
    const previous = termId.value
    termId.value = result.termId
    await router.replace({ path: '/courses', query: { term: String(result.termId) } })
    notice.value = result.alreadyEnrolled ? '你已加入这门课程。' : '已加入课程。'
    if (previous === termId.value) await load()
  })
  if (success) {
    joinCode.value = ''
    showJoin.value = false
  }
}
</script>
<template>
  <RouterLink v-if="schedule" :to="{ path: '/courses', query: { term: route.query.fromTerm ?? termQuery.term } }" class="back"><ArrowLeft :size="17"/>我的课程</RouterLink>
  <h1 v-if="schedule">课程表</h1>
  <div class="page-head split course-toolbar">
    <div class="toolbar">
      <div class="term-picker" @focusout="leaveTermPicker" @keydown.esc.stop="closeTermMenu(true)">
        <button ref="termTrigger" type="button" class="term-trigger" :aria-expanded="termMenu"
          aria-controls="term-options" :aria-label="'选择学期，' + (selectedTerm?.name ?? '暂无学期')"
          :disabled="terms.busy.value || !terms.data.value.length" @click="termMenu = !termMenu">
          {{ selectedTerm?.name ?? (terms.busy.value ? '正在读取学期…' : '暂无学期') }}
          <span class="term-chevron" aria-hidden="true"></span>
        </button>
        <Transition name="term-menu">
          <div v-show="termMenu" :inert="!termMenu" id="term-options" class="term-options" role="group" aria-label="学期选项">
            <button v-for="term in terms.data.value" :key="term.id" type="button"
              :aria-current="term.id === termId ? 'true' : undefined" @click="selectTerm(term.id)">
              {{ term.name }}<span v-if="term.id === termId" aria-hidden="true">✓</span>
            </button>
          </div>
        </Transition>
      </div>
    </div>
    <div v-if="schedule" class="toolbar"><span class="muted">{{ weekLabel(week) }}</span><WeekButtons v-model="week"/></div>
    <div v-else class="toolbar">
      <RouterLink class="button" :to="{ path: '/timetable', query: { ...termQuery, fromTerm: termQuery.term } }"><CalendarDays :size="17"/>查看课表</RouterLink>
      <button class="button primary" @click="showJoin = true"><Plus :size="17"/>加入课程</button>
    </div>
  </div>
  <p v-if="notice" class="good" role="status">{{ notice }}</p>
  <LoadState :busy="terms.busy.value || busy" :error="terms.error.value || error"
    :retain="!schedule && rows(data).length > 0" :skeleton="schedule ? 'load-lines' : 'course-grid'" @retry="terms.error.value ? terms.load() : load()">
    <template v-if="schedule">
      <p v-if="!days.some(day => day.slots.length)" class="card state">本周没有排课</p>
      <div v-else class="card timetable-scroll">
        <div class="timetable" :style="{ '--periods': periods }">
          <div class="timetable-label">节次</div>
          <div v-for="day in days" :key="day.date" class="timetable-label">{{ day.weekday }} <small>{{ day.date.slice(5) }}</small></div>
          <div v-for="period in periods" :key="period" class="period" :style="{ gridRow: period + 1, gridColumn: 1 }">第 {{ period }} 节</div>
          <div v-for="(day, i) in days" :key="'slots-' + day.date" class="day-slots" :style="{ gridColumn: i + 2 }">
            <RouterLink v-for="slot in day.slots" :key="slot.id ?? slot.offeringId + '-' + slot.startSection" :to="{ path: coursePath(slot.offeringId), query: termQuery }" class="schedule-block" :class="courseColor(slot.offeringId)" :style="{ gridRow: (slot.startSection || 1) + ' / ' + ((slot.endSection || slot.startSection || 1) + 1) }">
              <strong>{{ titleOf(slot) }}</strong><small>{{ slot.classroom }}{{ slot.startTime && slot.endTime ? ' · ' + slot.startTime + '–' + slot.endTime : '' }}</small>
            </RouterLink>
          </div>
        </div>
      </div>
    </template>
    <template v-else>
      <div v-if="rows(data).length" class="course-grid">
        <article v-for="course in rows(data)" :key="course.id" class="course-card" :class="courseColor(course.id)">
          <div class="split"><span class="course-mark"><BookOpen :size="21" aria-hidden="true"/></span><span v-if="course.courseCode || course.code" class="course-code">{{ course.courseCode || course.code }}</span></div>
          <h2>{{ titleOf(course) }}</h2><p>{{ teachersOf(course) }} · {{ course.termName }}</p>
          <div class="course-footer">
            <small :class="{ 'has-work': course.pendingAssignmentCount }">{{ course.pendingAssignmentCount ? course.pendingAssignmentCount + ' 份待提交作业' : '暂无待提交作业' }}</small>
            <RouterLink class="button" :to="{ path: coursePath(course.id), query: termQuery }">进入课程 <ArrowUpRight :size="15" aria-hidden="true"/></RouterLink>
          </div>
        </article>
      </div>
      <p v-else class="card state">这个学期还没有已加入的课程</p>
      <Pager v-model:page="page" :result="data"/>
    </template>
  </LoadState>
  <Modal v-if="showJoin" title="加入课程" :locked="saving" @close="showJoin = false">
    <form class="form" @submit.prevent="join">
      <label>课程码<input v-model.trim="joinCode" placeholder="输入老师分享的课程码" required></label>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :aria-busy="saving" :disabled="saving">{{ saving ? '加入中…' : '确认加入' }}</button>
    </form>
  </Modal>
</template>
