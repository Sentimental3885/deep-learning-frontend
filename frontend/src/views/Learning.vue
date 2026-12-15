<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, CheckSquare, Grid2X2, MessageSquare, Plus, SlidersHorizontal } from 'lucide-vue-next'
import LearningHeatmap from '../LearningHeatmap.vue'
import WeekButtons from '../WeekButtons.vue'
import TodoBoard from '../TodoBoard.vue'
import { localTime, useTodos } from '../todos'
import { get, post, put } from '../api'
import { assignmentTarget, courseColor, minutesLabel, rows, thisWeek, timeLabel, today, titleOf, useAction, useLoad, weekDays, weekLabel } from '../shared'
const route = useRoute()
const router = useRouter()
const sections = [['calendar', '一周计划', CalendarDays], ['heatmap', '学习热力图', Grid2X2], ['todos', '待办清单', CheckSquare], ['notebooks', '个人笔记', BookOpen], ['forum', '学习论坛', MessageSquare]]
const tab = computed(() => sections.some(([key]) => key === route.params.tab) ? route.params.tab : 'calendar')
const week = ref(thisWeek())
const page = ref(1)
const category = ref('')
const modal = ref('')
const todos = useTodos(()=>['todos','calendar'].includes(tab.value))
const scheduled = date => todos.list.value.filter(t=>t.date===date && !t.meta.dismissed)
const plan = ref({ title: '', date: today(), estimatedMinutes: 60 })
const capacity = ref({ weekdayMinutes: 120, weekendMinutes: 180 })
const notebook = ref({ termId: '', offeringId: '' })
watch([tab, category], () => { page.value = 1 })
const { data, busy, error, load } = useLoad([tab, week, page, category], () => {
  if (tab.value === 'heatmap' || tab.value === 'todos') return null
  const query = { page: page.value }
  if (tab.value === 'calendar') return get('/learning/calendar', { weekStart: week.value })
  if (tab.value === 'forum') return get('/forum/posts', { ...query, categoryId: category.value })
  return get('/learning/' + tab.value, query)
})
const categories = useLoad(tab, () => tab.value === 'forum' ? get('/forum/categories') : [])
const postId = computed(() => tab.value === 'forum' ? route.query.post : null)
const discussion = useLoad(postId, () => postId.value ? get('/forum/posts/' + postId.value) : null)
const terms = useLoad(modal, async () => {
  if (modal.value !== 'notebook') return []
  const list = rows(await get('/academic/terms'))
  notebook.value.termId = list.find(item => item.current)?.id ?? list[0]?.id ?? ''
  return list
}, [])
const offerings = useLoad(() => notebook.value.termId, () => notebook.value.termId ? get('/academic/my-offerings', { termId: notebook.value.termId, size: 100 }) : null)
watch(() => notebook.value.termId, () => { notebook.value.offeringId = '' })
const { run, saving, actionError } = useAction()
const days = computed(() => weekDays(week.value).map(day => ({ ...day, ...rows(data.value).find(entry => entry.date === day.date) })))
async function configureCapacity() {
  actionError.value = ''
  if (await run(async () => { capacity.value = await get('/learning/day-capacity') })) modal.value = 'capacity'
}
async function saveModal() {
  await run(async () => {
    if (modal.value === 'plan') await post('/learning/plans', { ...plan.value, title: plan.value.title.trim() })
    if (modal.value === 'capacity') await put('/learning/day-capacity', capacity.value)
    if (modal.value === 'notebook') {
      const result = await post('/learning/notebooks', { offeringId: Number(notebook.value.offeringId) })
      modal.value = ''
      await router.push('/notebooks/' + result.id)
      return
    }
    modal.value = ''
    await load()
  })
}
function startPlan() {
  actionError.value = ''
  plan.value = { title: '', date: today() >= week.value && today() <= days.value[6].date ? today() : week.value, estimatedMinutes: 60 }
  modal.value = 'plan'
}
</script>
<template>
  <div class="page-head split"><h1>个人学习中心</h1></div>
  <nav class="segment learning-tabs" aria-label="个人学习中心板块">
    <RouterLink v-for="[key,label,icon] in sections" :key="key" :to="'/learning/' + key" :class="{ active: tab === key }"><component :is="icon" :size="17"/>{{ label }}</RouterLink>
  </nav>
  <section class="card padded">
    <div class="split section-head">
      <h2>{{ sections.find(([key]) => key === tab)[1] }}</h2>
      <div v-if="tab === 'calendar'" class="toolbar">
        <button class="button" :disabled="saving" @click="configureCapacity"><SlidersHorizontal :size="17"/>个人日容量</button>
        <button class="button primary" @click="startPlan"><Plus :size="17"/>制定作业计划</button>
      </div>
      <button v-if="tab === 'notebooks'" class="button primary" @click="modal = 'notebook'; actionError = ''"><Plus :size="17"/>创建课程笔记本</button>
    </div>
    <div v-if="tab === 'calendar'" class="split calendar-header"><strong>{{ weekLabel(week) }}</strong><WeekButtons v-model="week"/></div>

    <div v-if="tab === 'forum'" class="toolbar forum-filter">
      <label for="forum-category">分类</label><select id="forum-category" v-model="category"><option value="">全部</option><option v-for="item in rows(categories.data.value)" :key="item.id" :value="item.id">{{ item.name }}</option></select>
      <span v-if="categories.error.value" class="error">{{ categories.error.value }} <button class="text-button" @click="categories.load">重试</button></span>
    </div>
    <p v-if="actionError && !modal" class="error" role="alert">{{ actionError }}</p>
    <LearningHeatmap v-if="tab === 'heatmap'"/>
    <TodoBoard v-else-if="tab==='todos'" :todos="todos"/>
    <LoadState v-else :busy="busy" :error="error" @retry="load">
      <template v-if="tab === 'calendar'">
        <div class="calendar-scroll">
          <div class="plan-calendar">
            <div v-for="day in days" :key="day.date" class="plan-day" :class="{ 'plan-today': day.date === today() }">
              <div class="split"><span>{{ day.weekday }}</span><strong>{{ day.date.slice(-2) }}</strong></div>
              <div class="plan-items">
                <RouterLink v-for="todo in scheduled(day.date)" :key="'todo-'+todo.id" class="plan-item lilac" to="/learning/todos">
                  <strong>{{ todo.content }}</strong><small>{{ todo.meta.at ? localTime(todo.time).slice(11) : '' }} · {{ todo.meta.previous?'下次提醒':todo.completed?'已完成':'待办提醒' }}</small>
                </RouterLink>
                <RouterLink v-for="deadline in day.assignmentDeadlines || []" :key="deadline.assignmentId ?? deadline.id" class="plan-item sand" :to="assignmentTarget(deadline, deadline.type === 'GROUP' ? 'tasks' : '')"><strong>{{ titleOf(deadline) }}</strong><small>{{ timeLabel(deadline.dueAt) }} 截止</small></RouterLink>
                <div v-for="item in day.plans || []" :key="item.id" class="plan-item sky"><strong>{{ item.title }}</strong><small>计划 {{ minutesLabel(item.estimatedMinutes) }}</small></div>
              </div>
              <div class="capacity">
                <progress :value="Math.min(day.plannedMinutes || 0, day.capacityMinutes || 0)" :max="day.capacityMinutes || 1" :aria-label="day.weekday + '已计划时长'"/>
                <small :class="{ urgent: day.overCapacity }">{{ minutesLabel(day.plannedMinutes) }} / {{ minutesLabel(day.capacityMinutes) }}</small>
              </div>
            </div>
          </div>
        </div>
        <div class="toolbar calendar-legend"><span><i class="lilac"></i>待办提醒</span><span><i class="sky"></i>个人计划</span><span><i class="sand"></i>课程截止</span></div>
      </template>

      <template v-else-if="tab === 'notebooks'">
        <div v-if="rows(data).length" class="notebook-grid">
          <RouterLink
            v-for="item in rows(data)" :key="item.id" :to="'/notebooks/' + item.id"
            class="notebook-cover" :class="courseColor(item.offeringId)"
          >
            <span class="notebook-backdrop" aria-hidden="true"/>
            <span class="notebook-pages" aria-hidden="true">
              <span class="notebook-sheet"/>
              <span class="notebook-sheet"/>
              <span class="notebook-sheet"/>
            </span>
            <span class="notebook-face">
              <span class="notebook-label"><strong>{{ item.courseName }}</strong><small>{{ item.noteCount }} 篇笔记</small></span>
              <span class="notebook-open" aria-hidden="true"><ArrowUpRight :size="15"/></span>
            </span>
          </RouterLink>
        </div>
        <p v-else class="state">还没有课程笔记本</p>
      </template>
      <template v-else>
        <RouterLink v-for="item in rows(data)" :key="item.id" :to="{ query: { post: item.id } }" class="line split question-row">
          <div><h3>{{ item.title }}</h3><p class="muted">{{ item.categoryName }} · {{ timeLabel(item.createdAt) }}</p></div><ArrowRight :size="18"/>
        </RouterLink>
        <p v-if="!rows(data).length" class="state">暂无帖子</p>
      </template>
      <Pager v-if="tab !== 'calendar'" v-model:page="page" :result="data"/>
    </LoadState>
  </section>
  <Modal v-if="modal" :title="{ plan:'制定作业计划', capacity:'个人日容量', notebook:'创建课程笔记本' }[modal]" :locked="saving" @close="modal = ''">
    <form class="form" @submit.prevent="saveModal">
      <template v-if="modal === 'plan'">
        <label>计划名称<input v-model.trim="plan.title" required></label>
        <label>日期<input v-model="plan.date" type="date" required></label>
        <label>预计用时（分钟）<input v-model.number="plan.estimatedMinutes" type="number" min="1" max="1440" required></label>
      </template>
      <template v-if="modal === 'capacity'">
        <label>工作日（分钟）<input v-model.number="capacity.weekdayMinutes" type="number" min="0" max="1440" required></label>
        <label>周末（分钟）<input v-model.number="capacity.weekendMinutes" type="number" min="0" max="1440" required></label>
      </template>
      <template v-if="modal === 'notebook'">
        <LoadState :busy="terms.busy.value" :error="terms.error.value" :empty="!terms.data.value.length" message="暂无学期" @retry="terms.load">
          <label>学期<select v-model="notebook.termId"><option v-for="term in terms.data.value" :key="term.id" :value="term.id">{{ term.name }}</option></select></label>
        </LoadState>
        <LoadState :busy="offerings.busy.value" :error="offerings.error.value" :empty="!rows(offerings.data.value).length" message="该学期暂无已加入的课程" @retry="offerings.load">
          <label>课程<select v-model="notebook.offeringId" required><option value="" disabled>选择课程</option><option v-for="course in rows(offerings.data.value)" :key="course.id" :value="course.id">{{ course.courseName }}</option></select></label>
        </LoadState>
      </template>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :disabled="saving || (modal === 'notebook' && !notebook.offeringId)">保存</button>
    </form>
  </Modal>
  <Modal v-if="postId" title="帖子详情" @close="router.replace('/learning/forum')">
    <LoadState :busy="discussion.busy.value" :error="discussion.error.value" @retry="discussion.load">
      <h3>{{ discussion.data.value?.title }}</h3><p class="muted">{{ timeLabel(discussion.data.value?.createdAt) }}</p><p class="prewrap">{{ discussion.data.value?.content }}</p>
    </LoadState>
  </Modal>
</template>
