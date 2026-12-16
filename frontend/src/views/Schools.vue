<script setup>
import { computed, ref } from 'vue'
import { Building2, Plus, UserPlus } from 'lucide-vue-next'
import { api, get, post, put } from '../api'
import { rows, useAction, useLoad } from '../shared'

const base = '/system/schools'
const selected = ref(null)
const page = ref(1)
const schools = useLoad(() => true, async () => {
  const items = await api('/auth/schools', { public: true })
  if (!items.some(item => item.id === selected.value)) select(items[0]?.id)
  return items
}, [])
const school = computed(() => schools.data.value.find(item => item.id === selected.value))
const admins = useLoad([selected, page], () => selected.value
  ? get(base + '/' + selected.value + '/admins', { page: page.value, size: 20 }) : null)
const dialog = ref('')
const titles = { create: '新增学校', rename: '修改校名', admin: '创建学校管理员' }
const name = ref('')
const stid = ref('')
const password = ref('')
const notice = ref('')
const { run, saving, actionError } = useAction()

function select(id) {
  page.value = 1
  selected.value = id
}
function open(kind) {
  name.value = kind === 'rename' ? school.value.schoolName : ''
  stid.value = ''
  password.value = ''
  actionError.value = ''
  notice.value = ''
  dialog.value = kind
}
function close() {
  password.value = ''
  dialog.value = ''
}
async function save() {
  await run(async () => {
    const kind = dialog.value
    const path = base + '/' + selected.value
    if (['create', 'rename'].includes(kind)) {
      if (!name.value.trim()) throw new Error('请填写学校名称。')
      const payload = { schoolName: name.value.trim() }
      const saved = kind === 'create' ? await post(base, payload) : await put(path, payload)
      select(saved.id)
      close()
      await schools.load()
    } else {
      if (new TextEncoder().encode(password.value).length > 72) {
        throw new Error('密码最多 72 个 UTF-8 字节。')
      }
      await post(path + '/admins', { stid: stid.value.trim(), temporaryPassword: password.value })
      close()
      await admins.load()
    }
    notice.value = titles[kind] + '成功'
  })
}
</script>
<template>
  <div class="page-head split">
    <h1>学校管理</h1>
    <button class="button primary" :disabled="schools.busy.value || saving" @click="open('create')"><Plus :size="17"/>新增学校</button>
  </div>
  <p v-if="notice" role="status" class="good">{{ notice }}</p>
  <LoadState :busy="schools.busy.value" :error="schools.error.value" :empty="!school" message="请先新增学校" @retry="schools.load">
    <div class="directory">
      <nav aria-label="选择学校">
        <button v-for="item in schools.data.value" :key="item.id" :aria-current="selected === item.id" @click="select(item.id)">
          <Building2 :size="18"/>{{ item.schoolName }}
        </button>
      </nav>
      <section class="card">
        <div class="split">
          <h2>{{ school.schoolName }}</h2>
          <button class="text-button" @click="open('rename')">修改校名</button>
        </div>
        <div class="split staff-heading">
          <h3>学校管理员</h3>
          <button class="button" @click="open('admin')"><UserPlus :size="17"/>创建管理员</button>
        </div>
        <LoadState :busy="admins.busy.value" :error="admins.error.value" :empty="!rows(admins.data.value).length" message="该校暂无管理员" @retry="admins.load">
          <div v-for="account in rows(admins.data.value)" :key="account.userId" class="split staff-row">
            <strong>{{ account.stid }}</strong>
            <span :class="account.status ? 'muted' : 'good'">{{ account.status ? '已禁用' : '正常' }}</span>
          </div>
          <Pager v-model:page="page" :result="admins.data.value"/>
        </LoadState>
      </section>
    </div>
  </LoadState>
  <Modal v-if="dialog" :title="titles[dialog]" :locked="saving" @close="close">
    <form class="form" @submit.prevent="save">
      <label v-if="['create','rename'].includes(dialog)">学校名称<input v-model="name" required maxlength="128"></label>
      <template v-else>
        <p>{{ school.schoolName }}</p>
        <label>学工号<input v-model.trim="stid" required maxlength="64"></label>
        <label>临时密码<input v-model="password" type="password" autocomplete="new-password" required minlength="12" maxlength="72"></label>
      </template>
      <p v-if="actionError" role="alert" class="error">{{ actionError }}</p>
      <button class="button primary" :disabled="saving">{{ saving ? '正在保存…' : '确认' }}</button>
    </form>
  </Modal>
</template>
<style scoped>
.directory { display:grid; grid-template-columns: minmax(200px,24%) minmax(0,1fr); gap:28px; align-items:start }
nav { display:grid; gap:4px }
nav button { display:flex; gap:12px; align-items:center; padding:15px; text-align:left; background:transparent; border:0; border-radius:10px; color:var(--ink); overflow-wrap:anywhere }
nav button:hover { background:var(--line) }
nav button[aria-current=true] { background:var(--nav); color:white }
.staff-heading { margin:26px 0 12px }
.staff-row { padding:16px 0; border-top:1px solid var(--line); overflow-wrap:anywhere }
@media(max-width:740px) { .directory { grid-template-columns:1fr } nav { display:flex; overflow:auto } nav button { flex:none } }
</style>
