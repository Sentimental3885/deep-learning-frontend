<script setup>
import { ref, watch } from 'vue'
import { get, post, put } from '../api'
import { rows, timeLabel, useAction, useLoad } from '../shared'
import { localTime } from '../todos'
import Marking from './Marking.vue'
import Groups from './Groups.vue'

const { base } = defineProps({ base: String })
const path = base + '/assignments'
const page = ref(1)
const type = ref('')
const selected = ref(null)
const mode = ref('')
const notice = ref('')
const draft = ref(null)
const { saving, actionError, run } = useAction()
watch(type, () => { page.value = 1 }, { flush:'sync' })
const { data, busy, error, load } = useLoad([page,type], () => get(path, { page:page.value, type:type.value }))
async function open(item, action) {
  notice.value = ''
  await run(async () => {
    const record = item ? await get(path + '/' + item.id) : null
    selected.value = record
    if (action === 'edit') {
      draft.value = {
        title:record?.title ?? '', type:record?.type ?? (type.value || 'INDIVIDUAL'),
        dueAt:record ? localTime(record.dueAt) : '', maxScore:record?.maxScore ?? 100,
        requirements:record?.requirements ?? '', submissionInstructions:record?.submissionInstructions ?? '',
        gradingInstructions:record?.gradingInstructions ?? '',
      }
    }
    mode.value = action
  })
}
async function save() {
  await run(async () => {
    const payload = { ...draft.value, dueAt:new Date(draft.value.dueAt).toISOString() }
    if (selected.value) await put(path + '/' + selected.value.id, payload)
    else await post(path, payload)
    mode.value = ''
    notice.value = '作业草稿已保存'
    await load()
  })
}
async function publish(item) {
  if (!window.confirm('确认发布《' + item.title + '》？发布后将锁定作业内容。')) return
  await run(async () => {
    await post(path + '/' + item.id + '/publish')
    notice.value = '作业已发布'
    await load()
  })
}
</script>
<template>
  <template v-if="mode === 'groups' || mode === 'mark'">
    <button class="text-button" @click="mode=''">← 返回作业列表</button>
    <h2 class="assignment-heading">{{ selected.title }}</h2>
    <Groups v-if="mode === 'groups'" :base="base" :assignment="selected"/>
    <Marking v-else :base="base" :assignment="selected"/>
  </template>
  <template v-else>
    <div class="page-head split">
      <h2>作业与批改</h2>
      <div class="toolbar">
        <select v-model="type" aria-label="作业类型"><option value="">全部作业</option><option value="INDIVIDUAL">个人作业</option><option value="GROUP">小组作业</option></select>
        <button class="button primary" :disabled="saving" @click="open(null,'edit')">新建作业</button>
      </div>
    </div>
    <p v-if="notice" class="good" role="status">{{ notice }}</p>
    <p v-if="!mode && actionError" class="error">{{ actionError }}</p>
    <LoadState :busy="busy" :error="error" :empty="!rows(data).length" message="暂无作业" @retry="load">
      <div class="staff-table"><table>
        <thead><tr><th>作业</th><th>截止时间</th><th>状态</th><th>操作</th></tr></thead>
        <tbody><tr v-for="item in rows(data)" :key="item.id">
          <td>{{ item.title }}<br><small>{{ item.type === 'GROUP' ? '小组' : '个人' }} · {{ item.maxScore }} 分</small></td>
          <td>{{ timeLabel(item.dueAt) }}</td>
          <td><span class="status-tag" :data-state="item.publishedAt ? 'PUBLISHED' : 'DRAFT'">{{ item.publishedAt ? '已发布' : '草稿' }}</span></td>
          <td>
            <button v-if="item.type === 'GROUP'" class="text-button" :disabled="saving" @click="open(item,'groups')">分组</button>
            <template v-if="!item.publishedAt">
              <button class="text-button" :disabled="saving" @click="open(item,'edit')">编辑</button>
              <button class="text-button" :disabled="saving" @click="publish(item)">发布</button>
            </template>
            <button v-else class="text-button" :disabled="saving" @click="open(item,'mark')">批改</button>
          </td>
        </tr></tbody>
      </table></div>
      <Pager v-model:page="page" :result="data"/>
    </LoadState>
  </template>
  <Modal v-if="mode==='edit'" :title="selected ? '编辑作业' : '新建作业'" :locked="saving" @close="mode=''">
    <form class="form" @submit.prevent="save">
      <label>作业名称<input v-model.trim="draft.title" required maxlength="128"></label>
      <label>类型<select v-model="draft.type" :disabled="!!selected"><option value="INDIVIDUAL">个人作业</option><option value="GROUP">小组作业</option></select></label>
      <label>截止时间（本地时间）<input v-model="draft.dueAt" type="datetime-local" required></label>
      <label>满分<input v-model.number="draft.maxScore" type="number" min="0.01" max="9999999.99" step="0.01" required></label>
      <label>作业要求<textarea v-model="draft.requirements" maxlength="8000" rows="4"/></label>
      <label>提交要求<textarea v-model="draft.submissionInstructions" maxlength="8000"/></label>
      <label>评分说明<textarea v-model="draft.gradingInstructions" maxlength="8000"/></label>
      <p v-if="actionError" class="error">{{ actionError }}</p>
      <button class="button primary" :disabled="saving">保存草稿</button>
    </form>
  </Modal>
</template>
<style scoped>
.assignment-heading { margin:16px 0 }
</style>
