<script setup>
import { computed, ref, watch } from 'vue'
import { get, post, put } from '../api'
import { options } from '../staff'
import { timeLabel, useAction, useLoad } from '../shared'
import AttachmentList from '../AttachmentList.vue'

const { base, assignment } = defineProps({ base:String, assignment:Object })
const root = base + '/assignments/' + assignment.id
const path = root + '/submissions'
const page = ref(1)
const states = { MISSING:'未交', UNSCORED:'待批改', DRAFT:'评分草稿', PUBLISHED:'已发布' }
const grouped = assignment.type === 'GROUP'
const names = useLoad(() => root, async () => {
  const items = grouped ? await get(root + '/groups') : await options(base + '/enrollments')
  return new Map(items.map(item => grouped ? [item.id,item.name] : [item.userId,item.name + ' · ' + item.stid]))
}, new Map())
function owner(item) {
  const key = grouped ? item.groupId : item.submitterUserId
  return names.data.value.get(key) ?? '编号 ' + key
}
const list = useLoad(() => path, () => options(path), [])
const search = ref('')
const filter = ref('')
const records = computed(() => {
  const submitted = new Set(list.data.value.map(item => grouped ? item.groupId : item.submitterUserId))
  const missing = []
  for (const id of names.data.value.keys()) {
    if (!submitted.has(id)) missing.push({ groupId:id, submitterUserId:id, gradeStatus:'MISSING' })
  }
  return [...list.data.value, ...missing]
})
const matched = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return keyword ? records.value.filter(item => owner(item).toLowerCase().includes(keyword)) : records.value
})
const filtered = computed(() => filter.value ? matched.value.filter(item => item.gradeStatus === filter.value) : matched.value)
const visible = computed(() => filtered.value.slice((page.value - 1) * 20, page.value * 20))
watch([filter, search], () => { page.value = 1 })
watch(() => filtered.value.length, count => {
  page.value = Math.max(1, Math.min(page.value, Math.ceil(count / 20)))
})
const submission = ref(null)
const grade = ref({})
const notice = ref('')
const { run, actionError, saving } = useAction()
const published = computed(() => submission.value?.gradeStatus === 'PUBLISHED')
const dirty = computed(() => grade.value.score !== (submission.value?.grade?.score ?? '') ||
  grade.value.comment !== (submission.value?.grade?.comment ?? ''))
async function open(item) {
  notice.value = ''
  await run(async () => {
    const record = await get(path + '/' + item.id)
    grade.value = { score:record.grade?.score ?? '', comment:record.grade?.comment ?? '' }
    submission.value = record
  })
}
function close() {
  if (!dirty.value || window.confirm('放弃未保存的评分修改？')) submission.value = null
}
async function save() {
  await run(async () => {
    const item = submission.value
    const saved = await put(path + '/' + item.id + '/grade', grade.value)
    item.grade = saved
    item.gradeStatus = 'DRAFT'
    notice.value = '评分草稿已保存'
    await list.load()
  })
}
async function publish() {
  if (dirty.value || !window.confirm('确认发布 ' + owner(submission.value) + ' 的成绩？发布后不能修改。')) return
  await run(async () => {
    await post(path + '/' + submission.value.id + '/grade/publish')
    submission.value = null
    notice.value = '评分已发布'
    await list.load()
  })
}
</script>
<template>
  <p class="muted">满分 {{ assignment.maxScore }} 分 · 截止于 {{ timeLabel(assignment.dueAt) }}</p>
  <p v-if="notice && !submission" class="good" role="status">{{ notice }}</p>
  <p v-if="actionError && !submission" class="error">{{ actionError }}</p>
  <LoadState :busy="list.busy.value || names.busy.value" :error="list.error.value || names.error.value"
    @retry="names.error.value ? names.load() : list.load()">
    <div class="toolbar grade-filters">
      <input type="search" v-model="search" :placeholder="grouped ? '搜索小组' : '搜索姓名或学号'" aria-label="筛选提交人">
      <button class="button" :aria-pressed="!filter" @click="filter = ''">全部 {{ matched.length }}</button>
      <button v-for="(label,key) in states" :key="key" class="button" :aria-pressed="filter === key" @click="filter = key">
        {{ label }} {{ matched.filter(item => item.gradeStatus === key).length }}
      </button>
    </div>
    <p v-if="!visible.length" class="state">暂无匹配记录</p>
    <div v-else class="staff-table record-table"><table>
      <thead><tr><th>{{ grouped ? '小组' : '学生' }}</th><th>提交时间</th><th>评分状态</th><th>操作</th></tr></thead>
      <tbody><tr v-for="item in visible" :key="item.id ?? 'missing-' + item.submitterUserId">
        <td>{{ owner(item) }}</td><td data-label="提交时间">{{ item.id ? timeLabel(item.submittedAt) : '—' }}</td>
        <td data-label="评分状态"><span class="status-tag" :data-state="item.gradeStatus">{{ states[item.gradeStatus] }}</span> {{ item.grade?.score }}</td>
        <td><button v-if="item.id" class="text-button" :disabled="saving" @click="open(item)">查看提交</button></td>
      </tr></tbody>
    </table></div>
    <Pager v-model:page="page" :result="{ total:filtered.length, size:20 }"/>
  </LoadState>
  <Modal class="review-dialog" v-if="submission" :title="owner(submission)" :locked="saving" @close="close">
    <div class="review-grid">
      <section class="review-work">
        <h3>提交内容</h3>
        <small>{{ timeLabel(submission.submittedAt) }}</small>
        <p v-if="submission.description" class="prewrap">{{ submission.description }}</p>
        <AttachmentList :files="submission.attachments" context="SUBMISSION" :record-id="submission.id"/>
        <details v-if="assignment.gradingInstructions"><summary>评分说明</summary><p class="prewrap">{{ assignment.gradingInstructions }}</p></details>
      </section>
      <form class="form" @submit.prevent="save">
        <h3>作业评分</h3>
        <label>得分（满分 {{ assignment.maxScore }}）<input v-model.number="grade.score" type="number" required min="0" :max="assignment.maxScore" step="0.01" :disabled="published || saving"></label>
        <label>评语<textarea v-model="grade.comment" rows="5" maxlength="8000" :disabled="published || saving"/></label>
        <p v-if="actionError" class="error">{{ actionError }}</p>
        <p v-if="published" class="good">评分已发布</p>
        <div v-else class="split">
          <button class="button" :disabled="saving">保存评分草稿</button>
          <span v-if="notice && !dirty" role="status" class="good">{{ notice }}</span>
          <button type="button" class="button primary" :disabled="saving || dirty || submission.gradeStatus !== 'DRAFT'" @click="publish">发布评分</button>
        </div>
      </form>
    </div>
  </Modal>
</template>
<style scoped>
.grade-filters { margin-top:16px; gap:6px }
.grade-filters input { flex:1; min-width:150px }
.grade-filters [aria-pressed=true] { color:var(--selected-text); background:var(--nav); border-color:var(--nav) }
.review-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(300px,40%); gap:24px }
.review-work { display:grid; gap:14px; align-content:start; overflow:auto; max-height:65vh; background:var(--canvas); padding:20px; border-radius:12px }
.review-work p { line-height:1.9 }
.review-grid .form { align-content:start; min-width:0 }
@media(max-width:760px) { .review-grid { grid-template-columns:100% } .review-work { max-height:40vh } }
</style>
