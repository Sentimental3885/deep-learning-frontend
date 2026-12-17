<script setup>
import { ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { get, patch, post, put, removeDraft, session } from '../api'
import { rows, timeLabel, useAction, useLoad } from '../shared'
import UploadZone from '../UploadZone.vue'
import AttachmentList from '../AttachmentList.vue'

const { base, kind, title } = defineProps({ base:String, kind:String, title:String })
const path = base + '/' + kind
const materials = kind === 'materials'
const questions = kind === 'questions'
const types = { SYLLABUS:'课程大纲', SLIDES:'课件', QUESTION_BANK:'题库' }
const page = ref(1)
const filter = ref('')
watch(filter, () => { page.value = 1 }, { flush: 'sync' })
const { data, busy, error, load } = useLoad([filter, page], () => get(path, {
  page:page.value, [materials ? 'type' : 'status']:filter.value,
}))
const { run, saving, actionError } = useAction()
const current = ref(null)
const draft = ref(null)
const existing = ref([])
const uploads = ref([])
const pending = ref(false)
const notice = ref('')

async function open(item) {
  notice.value = ''
  await run(async () => {
    const record = item && kind !== 'faqs' ? await get(path + '/' + item.id) : item
    current.value = record
    if (questions) draft.value = { content: record.reply?.content ?? '' }
    else if (materials) {
      existing.value = record?.attachments ?? []
      draft.value = {
        type: record?.type ?? (filter.value || 'SYLLABUS'), title: record?.title ?? '',
        description: record?.description ?? '', teachingWeek: record?.teachingWeek ?? 1,
        questionCount: record?.questionCount ?? 0, points: record?.knowledgePoints?.join('\n') ?? '',
      }
    } else draft.value = { title:record?.title ?? '', answer:record?.answer ?? '', sortOrder:record?.sortOrder ?? 0 }
  })
}
function close() {
  const unused = uploads.value
  uploads.value = []
  draft.value = null
  return Promise.allSettled(unused.map(file => removeDraft(file.id)))
}
function navigate() {
  if (!session.account) return true
  if (saving.value || pending.value) return false
  if (draft.value && !window.confirm('放弃当前编辑内容？')) return false
  close()
  return true
}
onBeforeRouteLeave(navigate)
onBeforeRouteUpdate(navigate)
async function save() {
  if (pending.value) return
  await run(async () => {
    let body = draft.value
    if (materials) {
      const { type, title, description, points, teachingWeek, questionCount } = draft.value
      body = {
        type, title, description,
        teachingWeek:type === 'SLIDES' ? teachingWeek : null,
        questionCount:type === 'QUESTION_BANK' ? questionCount : null,
        knowledgePoints:type === 'QUESTION_BANK' ? points.split('\n').map(s => s.trim()).filter(Boolean) : [],
        uploadIds:[...existing.value.map(file => file.uploadId), ...uploads.value.map(file => file.id)],
      }
    }
    if (current.value) await put(path + '/' + current.value.id + (questions ? '/reply' : ''), body)
    else await post(path, body)
    uploads.value = []
    draft.value = null
    notice.value = questions ? '已回复学生' : '已保存' + (materials && !current.value ? '资料草稿' : '')
    await load()
  })
}
async function visibility(item) {
  await run(async () => {
    await patch(path + '/' + item.id + '/visibility', { published:!item.published })
    notice.value = item.published ? '资料已隐藏' : '资料已发布'
    await load()
  })
}
</script>
<template>
  <div class="split page-head">
    <h2>{{ title }}</h2>
    <div class="toolbar">
      <select v-if="materials" v-model="filter" aria-label="资料类型">
        <option value="">全部资料</option><option v-for="(label,key) in types" :key="key" :value="key">{{ label }}</option>
      </select>
      <select v-if="questions" v-model="filter" aria-label="回复状态">
        <option value="">全部问题</option><option value="PENDING">待回复</option><option value="ANSWERED">已回复</option>
      </select>
      <button v-else class="button primary" :disabled="saving" @click="open(null)">{{ materials ? '新建资料' : '新增常见问题' }}</button>
    </div>
  </div>
  <p v-if="notice" class="good" role="status">{{ notice }}</p>
  <p v-if="actionError && !draft" class="error">{{ actionError }}</p>
  <LoadState :busy="busy" :error="error" :empty="!rows(data).length" :message="'暂无'+title" @retry="load">
    <div class="staff-table"><table>
      <thead><tr><th>标题</th><th>{{ materials ? '类型' : questions ? '提问人' : '排序' }}</th><th>操作</th></tr></thead>
      <tbody><tr v-for="item in rows(data)" :key="item.id">
        <td>{{ item.title }} <span v-if="materials" class="status-tag" :data-state="item.published ? 'PUBLISHED' : 'DRAFT'">{{ item.published ? '已发布' : '未发布' }}</span>
          <span v-if="questions" class="status-tag" :data-state="item.status">{{ item.status === 'PENDING' ? '待回复' : '已回复' }}</span></td>
        <td>{{ materials ? types[item.type] : questions ? item.authorName : item.sortOrder }}</td>
        <td><button class="text-button" :disabled="saving" @click="open(item)">{{ questions ? item.status === 'PENDING' ? '回复' : '查看回复' : '编辑' }}</button>
          <button v-if="materials" class="text-button" :disabled="saving" @click="visibility(item)">{{ item.published ? '隐藏' : '发布' }}</button>
        </td>
      </tr></tbody>
    </table></div>
    <Pager v-if="kind !== 'faqs'" v-model:page="page" :result="data"/>
  </LoadState>
  <Modal v-if="draft" :title="questions ? current.title : title" :locked="saving || pending" @close="close">
    <form class="form" @submit.prevent="save">
      <template v-if="questions">
        <small>{{ current.authorName }} · {{ timeLabel(current.createdAt) }}</small>
        <p class="prewrap">{{ current.description }}</p>
        <label>教师回复<textarea v-model.trim="draft.content" required rows="6" maxlength="8000"/></label>
      </template>
      <label v-else>标题<input v-model.trim="draft.title" required maxlength="128"></label>
      <template v-if="materials">
        <label>类型<select v-model="draft.type"><option v-for="(label,key) in types" :key="key" :value="key">{{ label }}</option></select></label>
        <label>简介<textarea v-model="draft.description" maxlength="8000" rows="4"/></label>
        <label v-if="draft.type === 'SLIDES'">教学周<input v-model.number="draft.teachingWeek" required type="number" min="1" max="53"></label>
        <template v-if="draft.type === 'QUESTION_BANK'">
          <label>题量<input v-model.number="draft.questionCount" required min="0" type="number"></label>
          <label>知识点（每行一项）<textarea v-model="draft.points" rows="3"/></label>
        </template>
        <div v-for="(file,index) in existing" :key="file.uploadId">
          <AttachmentList :files="[file]" context="MATERIAL" :record-id="current.id"/>
          <button type="button" class="text-button" @click="existing.splice(index,1)">移除此附件</button>
        </div>
        <UploadZone v-model="uploads" v-model:pending="pending" :disabled="saving"/>
      </template>
      <template v-if="kind === 'faqs'">
        <label>答案<textarea v-model.trim="draft.answer" required rows="6" maxlength="8000"/></label>
        <label>排序<input v-model.number="draft.sortOrder" required type="number"></label>
      </template>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :disabled="pending || saving">{{ questions ? '提交回复' : '保存' }}</button>
    </form>
  </Modal>
</template>
