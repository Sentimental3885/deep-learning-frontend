<script setup>
import { Upload, UserPlus } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { get, patch, post } from '../api'
import { rows, useAction, useLoad } from '../shared'
import { options, passwordError, validateAccount } from '../staff'

const props = defineProps({ school: String })
const path = props.school + '/accounts'
const role = ref(3)
const status = ref('')
const keyword = ref('')
const search = ref('')
const page = ref(1)
const classes = useLoad(() => props.school, () => options(props.school + '/classes'), [])
const classNames = computed(() => new Map(classes.data.value.map(item => [item.id, item.name])))
watch([role, status, keyword], () => { page.value = 1 }, { flush: 'sync' })
const list = useLoad([page, role, status, keyword], () => get(path, {
  role: role.value, status: status.value, keyword: keyword.value, page: page.value, size: 20,
}))
const dialog = ref('')
const account = ref(null)
const batch = ref([])
const draft = ref({})
const notice = ref('')
const { run, saving, actionError } = useAction()
const titles = { create: '新建账号', import: '批量导入', reset: '重置密码', status: '变更账号状态' }
function close() {
  dialog.value = ''
  draft.value = {}
  batch.value = []
}
function open(kind, item) {
  account.value = item
  draft.value = { role: role.value, stid: '', name: '', temporaryPassword: '', clazzId: null }
  notice.value = ''
  actionError.value = ''
  dialog.value = kind
}
async function preview(event) {
  batch.value = []
  const file = event.target.files[0]
  if (!file) return
  await run(async () => {
    if (file.size > 1024 * 1024) throw new Error('文件过大，请分批导入。')
    let records
    try { records = JSON.parse(await file.text()) }
    catch { throw new Error('无法解析 JSON 文件，请检查文件格式。') }
    if (!Array.isArray(records) || records.length < 1 || records.length > 100) throw new Error('请选择包含 1–100 个账号的 JSON 数组。')
    const seen = new Set()
    batch.value = records.map((record, index) => {
      const error = validateAccount(record ?? {}, classes.data.value)
      if (error) throw new Error('第 ' + (index + 1) + ' 条记录，' + error)
      const { stid, name, role, clazzId, temporaryPassword } = record
      if (seen.has(stid)) throw new Error('学工号重复，' + stid)
      seen.add(stid)
      return { stid, name, role, clazzId: clazzId ?? null, temporaryPassword }
    })
  })
}
async function save() {
  await run(async () => {
    const kind = dialog.value
    const userPath = path + '/' + account.value?.userId
    if (kind === 'create') {
      const error = validateAccount(draft.value, classes.data.value)
      if (error) throw new Error(error)
      await post(path, draft.value)
    } else if (kind === 'import') {
      if (!batch.value.length) throw new Error('请先选择文件并核对名单。')
      await post(path + '/import', batch.value)
    } else if (kind === 'reset') {
      const temporaryPassword = draft.value.temporaryPassword
      const error = passwordError(temporaryPassword)
      if (error) throw new Error(error)
      await post(userPath + '/reset-password', { temporaryPassword })
    } else {
      await patch(userPath + '/status', { status: account.value.status === 0 ? 1 : 0 })
    }
    notice.value = kind === 'import' ? '已导入 ' + batch.value.length + ' 个账号' : titles[kind] + '成功'
    close()
    await list.load()
    if (!rows(list.data.value).length && page.value > 1) page.value--
  })
}
</script>
<template>
  <div class="page-head split">
    <h1>师生账号</h1>
    <div class="toolbar">
      <button class="button" @click="open('import')"><Upload :size="16"/>批量导入</button>
      <button class="button primary" @click="open('create')"><UserPlus :size="16"/>新建账号</button>
    </div>
  </div>
  <form class="staff-actions" @submit.prevent="keyword = search.trim()">
    <select v-model="role" aria-label="身份"><option :value="3">学生</option><option :value="2">教师</option></select>
    <select v-model="status" aria-label="状态"><option value="">全部状态</option><option :value="0">正常</option><option :value="1">已禁用</option></select>
    <input v-model="search" aria-label="姓名或学工号" placeholder="姓名或学工号" type="search">
    <button class="button">查询</button>
  </form>
  <p v-if="notice" role="status" class="good">{{ notice }}</p>
  <LoadState :busy="list.busy.value || classes.busy.value" :error="list.error.value || classes.error.value" :empty="!rows(list.data.value).length" message="暂无匹配账号" @retry="classes.error.value ? classes.load() : list.load()">
    <div class="staff-table record-table">
      <table>
        <thead><tr><th>姓名</th><th>学工号</th><th v-if="role === 3">班级</th><th>状态</th><th>操作</th></tr></thead>
        <tbody><tr v-for="item in rows(list.data.value)" :key="item.userId">
          <td>{{ item.name }}</td><td data-label="学工号">{{ item.stid }}</td><td v-if="role === 3" data-label="班级">{{ classNames.get(item.clazzId) ?? '—' }}</td>
          <td data-label="状态"><span class="status-tag" :data-state="item.status ? 'DISABLED' : 'ACTIVE'">{{ item.status ? '已禁用' : '正常' }}</span></td>
          <td><button class="text-button" @click="open('reset', item)">重置密码</button>
            <button class="text-button" :class="{ danger: !item.status }" @click="open('status', item)">{{ item.status ? '启用' : '禁用' }}</button></td>
        </tr></tbody>
      </table>
    </div>
    <Pager v-model:page="page" :result="list.data.value"/>
  </LoadState>
  <Modal v-if="dialog" :title="titles[dialog]" :locked="saving" @close="close">
    <form class="form" @submit.prevent="save">
      <p v-if="account">{{ account.name }} · {{ account.stid }}</p>
      <template v-if="dialog === 'create'">
        <label>身份<select v-model="draft.role" @change="draft.clazzId = null"><option :value="3">学生</option><option :value="2">教师</option></select></label>
        <label>学工号<input v-model.trim="draft.stid" required maxlength="64"></label>
        <label>姓名<input v-model.trim="draft.name" required maxlength="64"></label>
        <label v-if="draft.role === 3">班级<select v-model="draft.clazzId" required>
          <option disabled :value="null">请选择班级</option>
          <option v-for="item in classes.data.value" :key="item.id" :value="item.id">{{ item.name }} · {{ item.enrollmentYear }} 级</option>
        </select></label>
      </template>
      <template v-if="dialog === 'import'">
        <p>选择含 1–100 条记录的 JSON 数组，字段为 stid、name、role、clazzId、temporaryPassword。教师用 2，班级填 null。学生用 3，填写班级编号。</p>
        <input class="import-file" type="file" accept=".json" aria-label="导入账号文件" :disabled="saving" @change="preview">
        <strong v-if="batch.length">导入预览 · {{ batch.length }} 人</strong>
        <div v-if="batch.length" class="staff-options">
          <p v-for="item in batch" :key="item.stid">{{ item.name }} · {{ item.stid }} · {{ item.role === 2 ? '教师' : classNames.get(item.clazzId) }}</p>
        </div>
      </template>
      <p v-else-if="dialog === 'status'">确认{{ account.status ? '启用' : '禁用' }}该账号？</p>
      <label v-else>临时密码<input v-model="draft.temporaryPassword" required type="password" autocomplete="new-password" minlength="12" maxlength="72" placeholder="至少 12 个字符"></label>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <button class="button primary" :class="{ danger: dialog === 'status' && !account?.status }" :disabled="saving || (dialog === 'import' && !batch.length)">{{ saving ? '处理中…' : dialog === 'import' ? '确认导入 ' + batch.length + ' 人' : '确认' }}</button>
    </form>
  </Modal>
</template>
