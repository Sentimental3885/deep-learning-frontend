<script setup>
import { Plus } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { get, patch, post, put } from '../api'
import { rows, teachersOf, timeLabel, useAction, useLoad } from '../shared'
import { options } from '../staff'
import OfferingTools from './OfferingTools.vue'

const { kind, school, title } = defineProps({ kind: String, school: String, title: String })
const definitions = {
  majors: [school + '/majors', '专业'],
  classes: [school + '/classes', '班级'],
  terms: ['/academic/terms', '学期'],
  courses: ['/academic/courses', '课程'],
  offerings: ['/academic/offerings', '开课'],
  forum: ['/forum/posts', '帖子'],
}
const [path, label] = definitions[kind]
const page = ref(1)
const filter = ref('')
const search = ref('')
const filterKey = { classes: 'majorId', offerings: 'termId', forum: 'categoryId', courses: 'keyword' }[kind]
const filters = useLoad(() => kind, async () => {
  if (kind === 'classes') return options(school + '/majors')
  if (kind === 'forum') return get('/forum/categories')
  if (kind === 'offerings') {
    const terms = await get('/academic/terms')
    filter.value = (terms.find(item => item.current) ?? terms[0])?.id ?? ''
    return terms
  }
  return []
}, [])
watch(filter, () => { page.value = 1 }, { flush: 'sync' })
const list = useLoad([page, filter], () => {
  if (kind === 'offerings' && !filter.value) return null
  const query = { page: page.value, size: 20 }
  if (filterKey) query[filterKey] = filter.value
  return get(path, kind === 'terms' ? undefined : query)
})
const entries = computed(() => rows(list.data.value))
const modal = ref('')
const draft = ref({})
const editing = ref(null)
const notice = ref('')
const tool = ref(null)
const { run, saving, actionError } = useAction()
const choices = useLoad(modal, async () => {
  if (kind !== 'offerings' || !modal.value) return null
  const [courses, teachers] = await Promise.all([
    editing.value ? [] : options('/academic/courses'),
    options(school + '/accounts', { role: 2, status: 0 }),
  ])
  return { courses, teachers }
})
function open(item = null, category = false) {
  actionError.value = ''
  notice.value = ''
  editing.value = item
  const id = item?.id
  if (category) {
    draft.value = { name: '' }
    modal.value = '新增分类'
    return
  }
  modal.value = id ? kind === 'offerings' ? '调整教师' : '编辑' + label : kind === 'forum' ? '发布帖子' : '新增' + label
  switch (kind) {
    case 'majors':
      draft.value = { name: item?.name ?? '' }
      break
    case 'classes':
      draft.value = { name: item?.name ?? '', majorId: item?.majorId ?? filter.value, enrollmentYear: item?.enrollmentYear ?? new Date().getFullYear() }
      break
    case 'courses':
      draft.value = { code: item?.code ?? '', name: item?.name ?? '', description: item?.description ?? '' }
      break
    case 'terms':
      draft.value = { name: item?.name ?? '', startDate: item?.startDate ?? '', endDate: item?.endDate ?? '', current: item?.current ?? false }
      break
    case 'offerings':
      draft.value = id ? { teacherIds: item.teachers.map(t => t.userId) } : { courseId: '', termId: filter.value, teacherIds: [] }
      break
    case 'forum':
      draft.value = { categoryId: filter.value, title: '', content: '' }
  }
}
async function save() {
  await run(async () => {
    const data = draft.value
    if (data.teacherIds && (data.teacherIds.length < 1 || data.teacherIds.length > 50)) throw new Error('请选择 1–50 位教师。')
    if (data.endDate < data.startDate) throw new Error('结束日期应在开始日期之后。')
    const id = editing.value?.id
    const category = modal.value === '新增分类'
    if (category) await post('/forum/categories', data)
    else if (!id) await post(path, data)
    else if (kind === 'offerings') await patch(path + '/' + id, data)
    else await put(path + '/' + id, data)
    notice.value = modal.value + '成功'
    modal.value = ''
    if (category) await filters.load()
    else await list.load()
  })
}
const detail = ref(null)
async function read(item) {
  await run(async () => { detail.value = await get(path + '/' + item.id) })
}
</script>
<template>
  <div class="page-head split">
    <h1>{{ title }}</h1>
    <div class="toolbar">
      <button v-if="kind === 'forum'" class="button" @click="open(null,true)">新增分类</button>
      <button class="button primary" :disabled="saving || (kind === 'offerings' && !filter)" @click="open()"><Plus :size="17"/>{{ kind === 'forum' ? '发布帖子' : '新增' + label }}</button>
    </div>
  </div>
  <form v-if="kind === 'courses'" class="staff-actions" @submit.prevent="filter = search.trim()">
    <input v-model="search" type="search" placeholder="课程名称或编号" aria-label="搜索课程"><button class="button">查询</button>
  </form>
  <div v-else-if="filterKey" class="staff-actions">
    <select v-model="filter" :aria-label="title + '筛选'">
      <option v-if="kind !== 'offerings'" value="">全部{{ kind === 'forum' ? '分类' : '专业' }}</option>
      <option v-for="item in filters.data.value" :key="item.id" :value="item.id">{{ item.name }}</option>
    </select>
    <RouterLink v-if="!filters.data.value.length && kind === 'offerings'" class="text-button" to="/admin/terms">前往创建学期</RouterLink>
  </div>
  <p v-if="notice" class="good" role="status">{{ notice }}</p>
  <p v-if="actionError && !modal" role="alert" class="error">{{ actionError }}</p>
  <LoadState :busy="filters.busy.value || list.busy.value" :error="filters.error.value || list.error.value" :empty="!entries.length" :message="'暂无' + label" @retry="filters.error.value ? filters.load() : list.load()">
    <div class="staff-table">
      <table>
        <thead><tr>
          <th>{{ kind === 'offerings' ? '课程' : label }}</th>
          <th v-if="kind === 'majors'">编号</th>
          <template v-if="kind === 'classes'"><th>班级编号</th><th>专业</th><th>入学年份</th></template>
          <template v-if="kind === 'terms'"><th>起止日期</th><th>当前学期</th></template>
          <template v-if="kind === 'courses'"><th>课程编号</th><th>简介</th></template>
          <th v-if="kind === 'offerings'">授课教师</th>
          <template v-if="kind === 'forum'"><th>分类</th><th>发布时间</th></template>
          <th>操作</th>
        </tr></thead>
        <tbody><tr v-for="item in entries" :key="item.id">
          <td>{{ item.name ?? item.courseName ?? item.title }}</td>
          <td v-if="kind === 'majors'">{{ item.id }}</td>
          <template v-if="kind === 'classes'"><td>{{ item.id }}</td><td>{{ filters.data.value.find(m => m.id === item.majorId)?.name }}</td><td>{{ item.enrollmentYear }}</td></template>
          <template v-if="kind === 'terms'"><td>{{ item.startDate }} 至 {{ item.endDate }}</td><td><span v-if="item.current" class="status-tag" data-state="ACTIVE">当前学期</span><span v-else>—</span></td></template>
          <template v-if="kind === 'courses'"><td>{{ item.code }}</td><td>{{ item.description || '—' }}</td></template>
          <td v-if="kind === 'offerings'">{{ teachersOf(item) }}</td>
          <template v-if="kind === 'forum'"><td>{{ item.categoryName }}</td><td>{{ timeLabel(item.createdAt) }}</td></template>
          <td>
            <button v-if="kind === 'forum'" class="text-button" :disabled="saving" @click="read(item)">查看</button>
            <button v-else class="text-button" @click="open(item)">{{ kind === 'offerings' ? '调整教师' : '编辑' }}</button>
            <template v-if="kind === 'offerings'">
              <button class="text-button" @click="tool = { item, tab:'schedule' }">排课</button>
              <button class="text-button" @click="tool = { item, tab:'enrollments' }">名单</button>
            </template>
          </td>
        </tr></tbody>
      </table>
    </div>
    <Pager v-if="kind !== 'terms'" v-model:page="page" :result="list.data.value"/>
  </LoadState>
  <OfferingTools v-if="tool" :offering="tool.item" :tab="tool.tab" @close="tool = null"/>
  <Modal v-if="detail" :title="detail.title" @close="detail = null"><p class="prewrap">{{ detail.content }}</p></Modal>
  <Modal v-if="modal" :title="modal" :locked="saving" @close="modal = ''">
    <form class="form" @submit.prevent="save">
      <label v-if="'name' in draft">名称<input v-model.trim="draft.name" :maxlength="kind === 'classes' ? 64 : 128" required></label>
      <template v-if="kind === 'classes'">
        <label>专业<select v-model="draft.majorId" required><option disabled value="">请选择专业</option>
          <option v-for="m in filters.data.value" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select></label>
        <label>入学年份<input v-model.number="draft.enrollmentYear" type="number" min="1900" max="9999" required></label>
      </template>
      <template v-if="kind === 'terms'">
        <label>开始日期<input v-model="draft.startDate" type="date" required></label>
        <label>结束日期<input v-model="draft.endDate" type="date" :min="draft.startDate" required></label>
        <label class="check"><input v-model="draft.current" type="checkbox">设为当前学期</label>
      </template>
      <template v-if="kind === 'courses'">
        <label>课程编号<input v-model.trim="draft.code" maxlength="64" required></label>
        <label>简介<textarea v-model="draft.description" rows="5" maxlength="8000"/></label>
      </template>
      <LoadState v-if="kind === 'offerings'" :busy="choices.busy.value" :error="choices.error.value" @retry="choices.load">
        <label v-if="!editing">课程<select v-model="draft.courseId" required><option disabled value="">请选择课程</option>
          <option v-for="item in choices.data.value.courses" :key="item.id" :value="item.id">{{ item.code }} · {{ item.name }}</option>
        </select></label>
        <strong v-else>{{ editing.courseName }}</strong>
        <p>授课教师</p>
        <div class="staff-options">
          <label v-for="t in choices.data.value.teachers" :key="t.userId" class="check"><input v-model="draft.teacherIds" type="checkbox" :value="t.userId">{{ t.name }} · {{ t.stid }}</label>
          <p v-if="!choices.data.value.teachers.length">暂无可用教师</p>
        </div>
      </LoadState>
      <template v-if="kind === 'forum' && 'title' in draft">
        <label>分类<select v-model="draft.categoryId" required><option disabled value="">请选择分类</option>
          <option v-for="item in filters.data.value" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select></label>
        <label>标题<input v-model.trim="draft.title" required maxlength="128"></label>
        <label>正文<textarea v-model.trim="draft.content" required rows="8" maxlength="50000"/></label>
      </template>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :disabled="saving || choices.busy.value || !!choices.error.value">{{ saving ? '正在保存…' : '确认' }}</button>
    </form>
  </Modal>
</template>
