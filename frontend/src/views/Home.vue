<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight, CalendarDays, ChevronDown } from 'lucide-vue-next'
import PrintedStat from '../PrintedStat.vue'
import AzhuMascot from '../AzhuMascot.vue'
import CalendarDatePicker from '../CalendarDatePicker.vue'
import FeedbackList from '../FeedbackList.vue'
import HomeDayTasks from '../HomeDayTasks.vue'
import MotionCollapse from '../MotionCollapse.vue'
import WeekButtons from '../WeekButtons.vue'
import { vTaskFeedback } from '../motion'
import { useTodos, priorities, localTime } from '../todos'
import { Bell } from 'lucide-vue-next'
import { get } from '../api'
import { assignmentTarget, dayKey, rows, shiftDay, thisWeek, timeLabel, today, useLoad, weekDays, weekLabel, weekStartOf, titleOf } from '../shared'
const homeWeek = thisWeek()
const week = ref(homeWeek)
const weekDirection = ref()
const selectedDate = ref('')
const pickerOpen = ref(false)
const pickerTrigger = ref()
const { data, busy, error, load } = useLoad(() => homeWeek, () => get('/learning/home', { weekStart: homeWeek }))
const { data: calendarDays, busy: calendarBusy, error: calendarError, load: loadCalendar } = useLoad(week, async () => {
  const selectedWeek = week.value
  if (selectedWeek === homeWeek) return []
  const result = await get('/learning/home', { weekStart: selectedWeek })
  return result?.days ?? []
}, [])
const viewingHomeWeek = computed(() => week.value === homeWeek)
const { data: overdueDays } = useLoad(week, async () => {
  const weekStart = week.value
  const calendar = rows(await get('/learning/calendar', { weekStart }))
  return { weekStart, dates: calendar.filter(day => rows(day.assignmentDeadlines)
    .some(task => task.submissionStatus === 'NOT_SUBMITTED')).map(day => day.date) }
})
const loadingDates = computed(() => viewingHomeWeek.value ? busy.value : calendarBusy.value)
const {list:dayTodos, pending, due, busy:dayTodosBusy,error:dayTodosError,load:loadDayTodos,
  saving,changing,actionError,toggle:changeTodo,remind}=useTodos()
const todoErrorSource = ref('')
const days = computed(() => {
  const source = loadingDates.value ? [] : viewingHomeWeek.value ? data.value?.days ?? [] : calendarDays.value
  return weekDays(week.value).map((day, index) => ({
    ...(source.find(item => item.date === day.date) ?? (source[index]?.date == null ? source[index] : undefined)),
    ...day,
  }))
})
const dayPreview = ref(null)
const previewDay = computed(() => days.value.find(day => day.date === dayPreview.value?.date))
const previewAssignments = computed(() => upcoming.value.filter(({ timestamp }) =>
  Number.isFinite(timestamp) && dayKey(new Date(timestamp)) === previewDay.value?.date))
function hideDayPreview() {
  dayPreview.value = null
}
function showDayPreview(event, date) {
  if (event.type === 'pointerenter' && event.pointerType !== 'mouse') return
  const rect = event.currentTarget.getBoundingClientRect()
  const width = Math.min(280, window.innerWidth - 24)
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
  const above = window.innerHeight - rect.bottom < 230 && rect.top >= 230
  dayPreview.value = { date, style: {
    width: width + 'px',
    left: left + 'px',
    ...(above ? { bottom: window.innerHeight - rect.top + 8 + 'px' } : { top: rect.bottom + 8 + 'px' }),
  } }
}
onMounted(() => {
  window.addEventListener('scroll', hideDayPreview, true)
  window.addEventListener('resize', hideDayPreview)
})
onUnmounted(() => {
  window.removeEventListener('scroll', hideDayPreview, true)
  window.removeEventListener('resize', hideDayPreview)
})
const counts = [
  ['待提交', 'pendingSubmission'],
  ['临近截止', 'nearDeadline'],
  ['已评分', 'graded'],
  ['个人待办', 'incompleteTodo'],
]
const activeStat = ref('')
const statLabel = computed(() => counts.find(([, key]) => key === activeStat.value)?.[0])
const { data: detailData, busy: detailBusy, error: detailError, load: loadDetail } = useLoad(activeStat, loadStat, [])
const detailItems = computed(() => activeStat.value === 'incompleteTodo'
  ? pending.value
  : detailData.value)
const currentDate = today()
const pickerAnchor = computed(() => selectedDate.value || (viewingHomeWeek.value ? currentDate : week.value))
const tomorrow = shiftDay(currentDate, 1)
function dayStatus(day) {
  if (day.date === tomorrow && Number(day.deadlineCount ?? day.count) > 0) return 'due-tomorrow'
  if (day.date < currentDate && overdueDays.value?.weekStart === week.value && overdueDays.value.dates.includes(day.date)) return 'past-due'
  return ''
}
const hasDeadlines = computed(() => Number(data.value?.counts?.nearDeadline) > 0)
const visibleTodos = computed(() => (dayTodosBusy.value || dayTodosError.value ? data.value?.todos || [] : dayTodos.value).slice(0,10))
const completedTodos = computed(() => visibleTodos.value.filter(todo => todo.completed).length)
const deadlineLabels = { today: '今天截止', tomorrow: '明天截止', overdue: '已截止' }
const upcoming = computed(() => {
  const now = Date.now()
  return (data.value?.upcomingAssignments ?? []).map(task => {
    const timestamp = Date.parse(task.dueAt)
    const date = Number.isFinite(timestamp) ? dayKey(new Date(timestamp)) : ''
    const timing = timestamp < now ? 'overdue' : date === currentDate ? 'today' : date === tomorrow ? 'tomorrow' : ''
    return { task, timing, timestamp }
  }).sort((a, b) => Number(a.timing === 'overdue') - Number(b.timing === 'overdue') ||
    (a.timestamp || Infinity) - (b.timestamp || Infinity))
})

async function collect(path, query = {}) {
  const size = 100
  const first = await get(path, { ...query, page: 1, size })
  const items = [...rows(first)]
  const pages = Math.ceil((first?.total ?? items.length) / (first?.size || size))
  for (let page = 2; page <= pages; page++) {
    items.push(...rows(await get(path, { ...query, page, size })))
  }
  return items
}

async function loadStat() {
  const key = activeStat.value
  if (!key) return []
  if (key === 'nearDeadline') return data.value?.upcomingAssignments ?? []
  if (key === 'incompleteTodo') return []
  const recent = data.value?.recentFeedback ?? []
  if (key === 'graded' && recent.length >= data.value?.counts?.graded) return recent
  if (!data.value?.counts?.[key]) return []
  const offerings = await collect('/academic/my-offerings')
  const assignments = []
  const status = key === 'graded' ? 'GRADED' : 'NOT_SUBMITTED'
  for (let index = 0; index < offerings.length; index += 3) {
    const batch = offerings.slice(index, index + 3)
    assignments.push(...(await Promise.all(batch.map(async course => {
      const items = await collect('/academic/offerings/' + course.id + '/assignments')
      return items.filter(item => item.submissionStatus === status)
        .map(item => ({ ...item, offeringId: course.id, courseName: course.courseName }))
    }))).flat())
  }
  if (key === 'graded') {
    const merged = new Map([...assignments, ...recent].map(item => [item.offeringId + ':' + (item.assignmentId ?? item.id), item]))
    return [...merged.values()].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  }
  return assignments.sort((a, b) => (Date.parse(a.dueAt) || Infinity) - (Date.parse(b.dueAt) || Infinity))
}

function openStat(key) {
  actionError.value = ''
  activeStat.value = key
}

function changeWeek(nextWeek) {
  if (nextWeek === week.value) return
  weekDirection.value = nextWeek > week.value ? 'week-forward' : 'week-back'
  week.value = nextWeek
  selectedDate.value = ''
}
async function selectDate(date) {
  const fromPicker = pickerOpen.value
  changeWeek(weekStartOf(date))
  selectedDate.value = date
  pickerOpen.value = false
  if (fromPicker) {
    await nextTick()
    const button = document.getElementById('home-day-' + date)
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest' })
  }
}
function closeDay() {
  document.getElementById('home-day-' + selectedDate.value)?.focus({ preventScroll: true })
  selectedDate.value = ''
}
async function closePicker() {
  pickerOpen.value = false
  await nextTick()
  pickerTrigger.value?.focus({ preventScroll: true })
}
function toggle(todo,source='home') {
  if(saving.value || dayTodosBusy.value || !todo.meta) return
  todoErrorSource.value=source
  return changeTodo(todo)
}
const target = task => assignmentTarget(task, task.type === 'GROUP' ? 'tasks' : '')
</script>
<template>
  <section v-if="due.length" class="reminders" aria-label="到期待办">
    <h2 role="status"><Bell :size="18"/> 待办提醒 · {{ due.length }}</h2>
    <div v-for="todo in due" :key="todo.id" class="split line reminder">
      <div><strong>{{ todo.content }}</strong><p class="muted">{{ priorities[todo.meta.priority] }} · {{ localTime(todo.time).replace('T',' ') }} {{ todo.meta.tags.map(tag=>'#'+tag).join(' ') }}</p></div>
      <div class="toolbar">
        <button class="button primary" :disabled="saving" :aria-busy="changing===todo.id" @click="toggle(todo,'reminder')">完成</button>
        <button class="button" :disabled="saving" @click="todoErrorSource='reminder';remind(todo,true)">10 分钟后提醒</button>
        <button class="text-button" :disabled="saving" @click="todoErrorSource='reminder';remind(todo,false)">关闭本次</button>
      </div>
    </div>
  </section>
  <p v-if="dayTodosError" class="error">待办提醒读取失败。<button class="text-button" @click="loadDayTodos">重试</button></p>
  <p v-if="actionError && (!todoErrorSource || todoErrorSource==='reminder')" class="error" role="alert">{{ actionError }}</p>
  <section class="card week-card home-list ruled-list" aria-labelledby="week-title">
    <div class="page-head split">
      <h1 id="week-title">本周课业</h1>
      <div class="toolbar">
        <button ref="pickerTrigger" class="week-range" type="button" aria-haspopup="dialog" :aria-label="'选择日期，当前显示 ' + weekLabel(week)" @click="pickerOpen = true">
          <CalendarDays :size="16" aria-hidden="true"/><span :key="week" :class="weekDirection">{{ weekLabel(week) }}</span><ChevronDown :size="14" aria-hidden="true"/>
        </button>
        <WeekButtons :model-value="week" @update:model-value="changeWeek"/>
      </div>
    </div>
    <div class="week-calendar" :class="weekDirection">
      <div :key="week" class="week-strip" :aria-busy="loadingDates">
        <button v-for="day in days" :id="'home-day-' + day.date" :key="day.date" class="week-day" type="button"
          :class="[{ today: day.date === currentDate }, dayStatus(day)]" :aria-current="day.date === currentDate ? 'date' : undefined"
          :aria-expanded="day.date === selectedDate" :aria-controls="selectedDate ? 'home-day-tasks' : undefined"
          :aria-label="day.date + ' ' + day.weekday + ((day.deadlineCount ?? day.count) ? '，' + (day.deadlineCount ?? day.count) + ' 项截止' : '')"
          @pointerenter="showDayPreview($event, day.date)" @pointerleave="hideDayPreview"
          @keydown.esc="hideDayPreview"
          @click="hideDayPreview(); selectDate(day.date)">
          <span>{{ day.weekday }}</span><time :datetime="day.date">{{ day.date.slice(-2) }}</time>
          <small v-if="dayStatus(day) === 'past-due'">逾期未交</small>
          <small v-else-if="day.deadlineCount ?? day.count">{{ day.deadlineCount ?? day.count }} 项截止</small>
        </button>
      </div>
      <div v-if="loadingDates" class="week-loading" role="status">
        <span class="sr-only">正在加载截止信息…</span>
      </div>
      <div v-else-if="!viewingHomeWeek && calendarError" class="week-feedback">
        <p role="alert">截止信息加载失败</p>
        <button class="button" type="button" @click="loadCalendar">重试</button>
      </div>
    </div>
    <MotionCollapse :open="!!selectedDate">
      <HomeDayTasks :date="selectedDate" :week="week" :home="data"
        :changing="changing" :todos="dayTodos" :todos-busy="dayTodosBusy" :todos-error="dayTodosError" :saving="saving" :action-error="todoErrorSource === 'day' ? actionError : ''"
        @close="closeDay" @toggle="toggle($event, 'day')" @retry-todos="loadDayTodos"/>
    </MotionCollapse>
  </section>
  <Teleport to="body">
    <Transition name="day-preview">
      <div v-if="previewDay && !pickerOpen" class="day-preview-glass" :style="dayPreview.style" aria-hidden="true">
        <strong>{{ Number(previewDay.date.slice(5, 7)) }} 月 {{ Number(previewDay.date.slice(8)) }} 日 · {{ previewDay.weekday }}</strong>
        <p v-if="loadingDates">正在加载截止信息…</p>
        <p v-else-if="viewingHomeWeek ? error : calendarError">截止信息暂不可用</p>
        <template v-else>
          <p>{{ (previewDay.deadlineCount ?? previewDay.count) ? (previewDay.deadlineCount ?? previewDay.count) + ' 项作业截止' : '当天暂无作业截止' }}</p>
          <ul v-if="previewAssignments.length">
            <li v-for="{ task } in previewAssignments.slice(0, 3)" :key="task.assignmentId ?? task.id">{{ titleOf(task) }}</li>
          </ul>
        </template>
        <small>点击查看当天作业和待办</small>
      </div>
    </Transition>
  </Teleport>
  <CalendarDatePicker v-if="pickerOpen" :anchor="pickerAnchor" :selected="selectedDate" @pick="selectDate" @close="closePicker"/>
  <LoadState skeleton="load-lines" :busy="busy" :error="error" @retry="load">
    <div class="columns home-columns">
      <section class="card padded home-list ruled-list deadlines" :class="{ 'has-deadlines': hasDeadlines }">
        <header class="section-head deadline-heading">
          <div>
            <h2>临近截止</h2>
            <p v-if="upcoming.length" class="muted">
              {{ upcoming.filter(item => item.timing === 'today').length }} 项今天截止 · {{ upcoming.filter(item => item.timing === 'tomorrow').length }} 项明天截止
            </p>
          </div>
          <AzhuMascot timer class="deadline-mascot"/>
        </header>
        <p v-if="!upcoming.length" class="state">近期没有待交作业</p>
        <div v-for="({ task, timing }, index) in upcoming" :key="task.offeringId + ':' + (task.assignmentId ?? task.id)" class="line split deadline-entry">
          <span class="deadline-number" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <h3>{{ titleOf(task) }}</h3>
            <p class="muted task-meta">
              {{ task.courseName }}
              <span v-if="timing" class="deadline-tag" :data-timing="timing">{{ deadlineLabels[timing] }}</span>
              <span v-if="task.dueAt">{{ timeLabel(task.dueAt) }}{{ timing ? '' : ' 截止' }}</span>
            </p>
          </div>
          <RouterLink class="button" :class="{ primary: timing === 'today' }" :to="target(task)">{{ task.type === 'GROUP' ? '查看分工' : timing === 'overdue' ? '查看作业' : '去提交' }}</RouterLink>
        </div>
      </section>
      <section class="home-tasks" aria-label="个人待办">
        <div class="home-tasks-paper">
          <div class="split home-tasks-heading">
            <h2>今天要做</h2>
            <RouterLink to="/learning/todos" aria-label="查看全部任务" title="查看全部任务">
              手写清单　{{ String(visibleTodos.length).padStart(2, '0') }}
            </RouterLink>
          </div>
          <p class="home-tasks-caption">给自己留个小提醒：</p>
          <p v-if="!visibleTodos.length" class="home-tasks-empty">还没有个人待办</p>
          <template v-else>
            <ul class="home-tasks-list">
              <li v-for="todo in visibleTodos" :key="todo.id">
                <label v-task-feedback="todo.completed" :aria-busy="changing===todo.id" class="home-task" :class="{ 'is-complete': todo.completed }">
                  <input type="checkbox" :checked="todo.completed" :aria-disabled="saving" :disabled="!todo.meta" @click.prevent="toggle(todo)">
                  <span class="home-task-text">{{ todo.content }}<small v-if="todo.meta?.at && !todo.meta.dismissed && (!todo.completed || todo.meta.previous)"> · {{ todo.meta.previous?'下次 ' : '' }}{{ timeLabel(todo.time) }}</small></span>
                </label>
              </li>
            </ul>
            <div class="split home-tasks-count" role="status">
              <span>完成 {{ completedTodos }} / {{ visibleTodos.length }}</span>
              <div class="home-tasks-track" aria-hidden="true">
                <div :style="{ width: (100 * completedTodos / visibleTodos.length) + '%' }"></div>
                <svg viewBox="0 0 24 24">
                  <circle v-for="n in 5" :key="n" cx="12" cy="5" r="4.6" fill="#e95740" :transform="'rotate(' + n * 72 + ' 12 12)'"/>
                  <circle cx="12" cy="12" r="3.6" fill="#fffdf6"/>
                </svg>
              </div>
            </div>
          </template>
        </div>
        <p v-if="actionError && todoErrorSource === 'home'" class="error" role="alert">{{ actionError }}</p>
      </section>
    </div>
    <section class="stats" aria-label="学习统计">
      <PrintedStat v-for="[label, key] in counts" :key="key" :label="label" :kind="key"
        :count="key==='incompleteTodo' && !dayTodosBusy && !dayTodosError ? pending.length : data.counts?.[key] ?? 0"
        @click="openStat(key)"/>
    </section>
    <section class="card padded home-list ruled-list feedback-list">
      <header class="section-head deadline-heading">
        <h2>最近反馈</h2>
        <svg class="deadline-stamp" viewBox="0 0 56 56" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">
          <path d="M14 5h30v43H14z" stroke="currentColor" fill="#fffdf8"/>
          <path d="M20 13h17M20 20h17M20 27h10" stroke="currentColor"/>
          <g transform="rotate(-12 36 39)" stroke="#d74532">
            <rect x="24" y="29" width="24" height="19" rx="2" fill="#fbe3d9"/>
            <path d="m29 38 5 4 9-9"/>
          </g>
        </svg>
      </header>
      <p v-if="!data.recentFeedback?.length" class="muted">暂无已发布的评分</p>
      <div v-for="(feedback, index) in data.recentFeedback" :key="feedback.submissionId ?? feedback.assignmentId" class="line split deadline-entry">
        <span class="deadline-number" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
        <h3>{{ titleOf(feedback) }}</h3>
        <div class="toolbar"><span class="score"><strong>{{ feedback.score }}</strong> / {{ feedback.maxScore }}</span><RouterLink class="button" :to="assignmentTarget(feedback, 'feedback')">查看评语</RouterLink></div>
      </div>
    </section>
  </LoadState>
  <Modal v-if="activeStat" :title="statLabel" @close="activeStat = ''">
    <p v-if="actionError && todoErrorSource === 'stat'" class="error" role="alert">{{ actionError }}</p>
    <LoadState :busy="detailBusy" :error="detailError" :empty="!detailItems.length" :message="'暂无' + statLabel + (activeStat === 'incompleteTodo' ? '事项' : '作业')" @retry="loadDetail">
      <div class="stat-detail-list">
        <FeedbackList v-if="activeStat === 'incompleteTodo'">
          <label v-for="todo in detailItems" :key="todo.id" class="check line" :aria-busy="changing===todo.id">
            <input type="checkbox" :checked="todo.completed" :disabled="saving" @click.prevent="toggle(todo, 'stat')">{{ todo.content }}
          </label>
        </FeedbackList>
        <div v-else v-for="item in detailItems" :key="item.offeringId + ':' + (item.assignmentId ?? item.id)" class="line split">
          <div>
            <h3>{{ titleOf(item) }}</h3>
            <p class="muted task-meta">{{ item.courseName }} <span v-if="activeStat !== 'graded' && item.dueAt">{{ timeLabel(item.dueAt) }} 截止</span></p>
          </div>
          <span v-if="activeStat === 'graded' && item.score != null" class="score"><strong>{{ item.score }}</strong> / {{ item.maxScore }}</span>
          <RouterLink v-if="activeStat === 'graded'" class="button" :to="assignmentTarget(item, 'feedback')">查看评语</RouterLink>
          <RouterLink v-else class="button" :to="target(item)">{{ item.type === 'GROUP' ? '查看分工' : Date.parse(item.dueAt) < Date.now() ? '查看作业' : '去提交' }}</RouterLink>
        </div>
      </div>
    </LoadState>
    <RouterLink v-if="activeStat === 'incompleteTodo'" class="text-link" to="/learning/todos">查看全部任务 <ArrowRight :size="16"/></RouterLink>
  </Modal>
</template>
<style scoped>
.reminders{padding:18px 22px 8px;background:#fff8df;border:1px solid #ead899;border-left:5px solid #d99535;border-radius:14px;margin-bottom:18px;color:#563d1c}
.reminder{flex-wrap:wrap;overflow-wrap:anywhere}
.reminder .toolbar{gap:8px}
.reminder p{color:#735c3e}
.home-task-text small{color:#6b623e;font-size:.76rem}
</style>
