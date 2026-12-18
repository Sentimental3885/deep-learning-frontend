<script setup>
import FeedbackList from './FeedbackList.vue'
import { vTaskFeedback } from './motion'
import { computed } from 'vue'
import { ArrowRight, X } from 'lucide-vue-next'
import { get } from './api'
import { assignmentTarget, dateLabel, dayKey, minutesLabel, rows, statusText, timeLabel, titleOf, useLoad, weekDays } from './shared'

const props = defineProps({
  date: { type: String, required: true },
  week: { type: String, required: true },
  home: Object,
  changing: [Number, String],
  todos: Array,
  todosBusy: Boolean,
  todosError: String,
  saving: Boolean,
  actionError: String,
})
const emit = defineEmits(['close', 'toggle', 'retry-todos'])

const { data: calendar, busy, error, load } = useLoad(() => props.week, async () => {
  const week = props.week
  return { week, days: rows(await get('/learning/calendar', { weekStart: week })) }
})
const day = computed(() => calendar.value?.week === props.week ? calendar.value.days.find(item => item.date === props.date) : null)
const weekday = computed(() => weekDays(props.week).find(item => item.date === props.date)?.weekday)
const heading = computed(() => dateLabel(props.date) + ' ' + weekday.value + '任务')
const keyOf = task => task.offeringId + ':' + (task.assignmentId ?? task.id)

const deadlines = computed(() => {
  const known = new Map()
  for (const task of props.home?.upcomingAssignments ?? []) known.set(keyOf(task), { ...task, submissionStatus: task.submissionStatus ?? 'NOT_SUBMITTED' })
  for (const task of props.home?.recentFeedback ?? []) known.set(keyOf(task), { ...task, submissionStatus: 'GRADED' })
  return rows(day.value?.assignmentDeadlines)
    .map(task => {
      const record = known.get(keyOf(task))
      return { ...record, ...task, submissionStatus: task.submissionStatus ?? record?.submissionStatus }
    })
    .sort((a, b) => (Date.parse(a.dueAt) || Infinity) - (Date.parse(b.dueAt) || Infinity))
})

const { data: details, busy: detailBusy } = useLoad(deadlines, async () => {
  const missing = deadlines.value.filter(task => task.offeringId != null && (task.assignmentId ?? task.id) != null && (!task.submissionStatus || !task.type))
  const result = new Map()
  for (let index = 0; index < missing.length; index += 4) {
    await Promise.all(missing.slice(index, index + 4).map(async task => {
      const info = await get('/academic/offerings/' + task.offeringId + '/assignments/' + (task.assignmentId ?? task.id)).catch(() => null)
      if (info) result.set(keyOf(task), info)
    }))
  }
  return result
}, new Map())
const assignments = computed(() => deadlines.value.map(task => {
  const info = detailBusy.value ? null : details.value.get(keyOf(task))
  return { ...task, type: task.type ?? info?.type, submissionStatus: task.submissionStatus ?? info?.submissionStatus, courseName: task.courseName ?? info?.courseName }
}))
const isOverdue = task => Number.isFinite(Date.parse(task.dueAt)) && Date.parse(task.dueAt) <= Date.now()
function assignmentAction(task) {
  const status = task.submissionStatus
  if (status === 'GRADED') return { text: '查看评语', path: assignmentTarget(task, 'feedback') }
  if (task.type === 'GROUP') return { text: '查看分工', path: assignmentTarget(task, 'tasks') }
  const canSubmit = status === 'NOT_SUBMITTED' && Number.isFinite(Date.parse(task.dueAt)) && !isOverdue(task)
  return { text: canSubmit ? '去提交' : '查看作业', path: assignmentTarget(task) }
}
function todoDate(todo) {
  const value = todo.date ?? todo.dueDate ?? todo.dueAt
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? dayKey(new Date(timestamp)) : ''
}
const datedTodos = computed(() => props.todos.filter(todo => todoDate(todo) === props.date))
const undatedTodos = computed(() => props.todos.filter(todo => !todoDate(todo) && !todo.completed).slice(0, 5))
</script>

<template>
  <section id="home-day-tasks" class="home-day-tasks" aria-labelledby="home-day-heading">
    <div class="split day-task-header">
      <h2 id="home-day-heading" aria-live="polite">{{ heading }}</h2>
      <button class="icon-button" type="button" aria-label="收起当天任务" @click="emit('close')"><X :size="17" aria-hidden="true"/></button>
    </div>
    <div class="columns day-task-columns">
      <section class="day-task-section" aria-labelledby="day-assignments-label">
        <h3 id="day-assignments-label">当天截止的作业</h3>
        <LoadState :busy="busy" :error="error" :empty="!assignments.length" message="当天没有截止作业" @retry="load">
          <ul class="day-task-list">
            <li v-for="task in assignments" :key="keyOf(task)" class="line split">
              <div>
                <strong>{{ titleOf(task) }}</strong>
                <p class="muted task-meta">
                  <span v-if="task.courseName">{{ task.courseName }}</span>
                  <span v-if="task.dueAt">{{ timeLabel(task.dueAt) }} 截止</span>
                  <span v-if="task.submissionStatus" class="pill" :class="task.submissionStatus.toLowerCase()">
                    {{ task.submissionStatus === 'NOT_SUBMITTED' && isOverdue(task) ? '逾期未交' : statusText(task.submissionStatus) }}
                  </span>
                </p>
              </div>
              <RouterLink v-if="task.offeringId != null && (task.assignmentId ?? task.id) != null" class="button" :to="assignmentAction(task).path">{{ assignmentAction(task).text }}</RouterLink>
            </li>
          </ul>
        </LoadState>
      </section>
      <section class="day-task-section" aria-labelledby="day-personal-label">
        <h3 id="day-personal-label">个人计划与待办</h3>
        <template v-if="!busy && !error">
          <ul v-if="day?.plans?.length" class="day-task-list">
            <li v-for="plan in day.plans" :key="plan.id" class="line split">
              <span>{{ titleOf(plan) }}</span><small v-if="plan.estimatedMinutes != null">{{ minutesLabel(plan.estimatedMinutes) }}</small>
            </li>
          </ul>
          <p v-else class="day-empty muted">当天没有安排个人计划</p>
        </template>
        <LoadState :busy="todosBusy" :error="todosError" @retry="emit('retry-todos')">
          <template v-if="datedTodos.length">
            <h4>当天的个人待办</h4>
            <FeedbackList>
              <label v-for="todo in datedTodos" :key="todo.id" v-task-feedback="todo.completed" :aria-busy="changing===todo.id" class="check todo-short" :class="{ done: todo.completed }">
                <input type="checkbox" :checked="todo.completed" :aria-disabled="saving" @click.prevent="emit('toggle', todo)"> {{ todo.content }} <small v-if="todo.meta?.at">{{ todo.meta.previous?'下次 ':'' }}{{ new Date(todo.time).toTimeString().slice(0,5) }}</small>
              </label>
            </FeedbackList>
          </template>
          <template v-if="undatedTodos.length">
            <h4>未安排日期的待办</h4>
            <FeedbackList>
              <label v-for="todo in undatedTodos" :key="todo.id" v-task-feedback="todo.completed" :aria-busy="changing===todo.id" class="check todo-short">
                <input type="checkbox" :checked="todo.completed" :aria-disabled="saving" @click.prevent="emit('toggle', todo)"> {{ todo.content }}
              </label>
            </FeedbackList>
          </template>
          <RouterLink class="text-link day-todo-link" to="/learning/todos">查看全部待办 <ArrowRight :size="15" aria-hidden="true"/></RouterLink>
        </LoadState>
        <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      </section>
    </div>
  </section>
</template>
