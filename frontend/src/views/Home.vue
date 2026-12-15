<script setup>
import { computed, nextTick, ref } from 'vue'
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, ClipboardCheck, Clock3, ListChecks, SquarePen } from 'lucide-vue-next'
import CalendarDatePicker from '../CalendarDatePicker.vue'
import HomeDayTasks from '../HomeDayTasks.vue'
import WeekButtons from '../WeekButtons.vue'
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
const loadingDates = computed(() => viewingHomeWeek.value ? busy.value : calendarBusy.value)
const {list:dayTodos, pending, due, busy:dayTodosBusy,error:dayTodosError,load:loadDayTodos,
  saving,actionError,toggle:changeTodo,remind}=useTodos()
const todoErrorSource = ref('')
const days = computed(() => {
  const source = loadingDates.value ? [] : viewingHomeWeek.value ? data.value?.days ?? [] : calendarDays.value
  return weekDays(week.value).map((day, index) => ({
    ...(source.find(item => item.date === day.date) ?? (source[index]?.date == null ? source[index] : undefined)),
    ...day,
  }))
})
const counts = [
  ['待提交', 'pendingSubmission', SquarePen, 'sky'],
  ['临近截止', 'nearDeadline', Clock3, 'sand'],
  ['已评分', 'graded', ClipboardCheck, 'sage'],
  ['个人待办', 'incompleteTodo', ListChecks, 'lilac'],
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
  const terms = rows(await get('/academic/terms'))
  const courses = (await Promise.all(terms.map(term => collect('/academic/my-offerings', { termId: term.id })))).flat()
  const offerings = [...new Map(courses.map(course => [course.id, course])).values()]
  const assignments = []
  const status = key === 'graded' ? 'GRADED' : 'NOT_SUBMITTED'
  for (let index = 0; index < offerings.length; index += 3) {
    const batch = offerings.slice(index, index + 3)
    assignments.push(...(await Promise.all(batch.flatMap(course => ['INDIVIDUAL', 'GROUP'].map(async type => {
      const items = await collect('/academic/offerings/' + course.id + '/assignments', { type })
      return items.filter(item => item.submissionStatus === status)
        .map(item => ({ ...item, type, offeringId: course.id, courseName: course.courseName }))
    })))).flat())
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
        <button class="button primary" :disabled="saving" @click="toggle(todo,'reminder')">完成</button>
        <button class="button" :disabled="saving" @click="todoErrorSource='reminder';remind(todo,true)">10 分钟后提醒</button>
        <button class="text-button" :disabled="saving" @click="todoErrorSource='reminder';remind(todo,false)">关闭本次</button>
      </div>
    </div>
  </section>
  <p v-if="dayTodosError" class="error">待办提醒读取失败。<button class="text-button" @click="loadDayTodos">重试</button></p>
  <p v-if="actionError && (!todoErrorSource || todoErrorSource==='reminder')" class="error">{{ actionError }}</p>
  <section class="card week-card" aria-labelledby="week-title">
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
          :class="{ today: day.date === currentDate }" :aria-current="day.date === currentDate ? 'date' : undefined"
          :aria-expanded="day.date === selectedDate" :aria-controls="selectedDate ? 'home-day-tasks' : undefined"
          :aria-label="day.date + ' ' + day.weekday + ((day.deadlineCount ?? day.count) ? '，' + (day.deadlineCount ?? day.count) + ' 项截止' : '')"
          @click="selectDate(day.date)">
          <span>{{ day.weekday }}</span><time :datetime="day.date">{{ day.date.slice(-2) }}</time>
          <small v-if="day.deadlineCount ?? day.count">{{ day.deadlineCount ?? day.count }} 项截止</small>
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
    <HomeDayTasks v-if="selectedDate" :date="selectedDate" :week="week" :home="data"
      :todos="dayTodos" :todos-busy="dayTodosBusy" :todos-error="dayTodosError" :saving="saving" :action-error="todoErrorSource === 'day' ? actionError : ''"
      @close="closeDay" @toggle="toggle($event, 'day')" @retry-todos="loadDayTodos"/>
  </section>
  <CalendarDatePicker v-if="pickerOpen" :anchor="pickerAnchor" :selected="selectedDate" @pick="selectDate" @close="closePicker"/>
  <LoadState :busy="busy" :error="error" @retry="load">
    <div class="columns home-columns">
      <section class="card padded home-list deadlines" :class="{ 'has-deadlines': hasDeadlines }">
        <h2 class="section-head">临近截止</h2>
        <p v-if="!upcoming.length" class="state">近期没有待交作业</p>
        <div v-for="{ task, timing } in upcoming" :key="task.offeringId + ':' + (task.assignmentId ?? task.id)" class="line split">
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
                <label class="home-task" :class="{ 'is-complete': todo.completed }">
                  <input type="checkbox" :checked="todo.completed" :disabled="saving || !todo.meta" @click.prevent="toggle(todo)">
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
      <button v-for="[label, key, icon, color] in counts" :key="key" type="button" class="card stat"
        :class="key === 'nearDeadline' ? (hasDeadlines ? 'stat-deadlines' : 'stat-neutral') : color" aria-haspopup="dialog" @click="openStat(key)">
        <div class="stat-icon"><component :is="icon" :size="19" aria-hidden="true"/></div>
        <div class="stat-value"><span>{{ label }}</span><strong>{{ key==='incompleteTodo' && !dayTodosBusy && !dayTodosError ? pending.length : data.counts?.[key] ?? 0 }}</strong></div>
        <ChevronRight class="stat-chevron" :size="17" aria-hidden="true"/>
      </button>
    </section>
    <section class="card padded home-list">
      <h2 class="section-head">最近反馈</h2>
      <p v-if="!data.recentFeedback?.length" class="muted">暂无已发布的评分</p>
      <div v-for="feedback in data.recentFeedback" :key="feedback.submissionId ?? feedback.assignmentId" class="line split">
        <h3>{{ titleOf(feedback) }}</h3>
        <div class="toolbar"><span class="score"><strong>{{ feedback.score }}</strong> / {{ feedback.maxScore }}</span><RouterLink class="button" :to="assignmentTarget(feedback, 'feedback')">查看评语</RouterLink></div>
      </div>
    </section>
  </LoadState>
  <Modal v-if="activeStat" :title="statLabel" @close="activeStat = ''">
    <p v-if="actionError && todoErrorSource === 'stat'" class="error" role="alert">{{ actionError }}</p>
    <LoadState :busy="detailBusy" :error="detailError" :empty="!detailItems.length" :message="'暂无' + statLabel + (activeStat === 'incompleteTodo' ? '事项' : '作业')" @retry="loadDetail">
      <div class="stat-detail-list">
        <template v-if="activeStat === 'incompleteTodo'">
          <label v-for="todo in detailItems" :key="todo.id" class="check line">
            <input type="checkbox" :checked="todo.completed" :disabled="saving" @click.prevent="toggle(todo, 'stat')">{{ todo.content }}
          </label>
        </template>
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
