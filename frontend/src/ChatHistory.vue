<script setup>
import MotionCollapse from './MotionCollapse.vue'
import { computed, ref } from 'vue'
import { Ellipsis, History, PencilLine, Pin, PinOff, Trash2, X } from 'lucide-vue-next'
import { get, session } from './api'
import { rows, timeLabel } from './shared'

const props = defineProps({ active: String, locked: Boolean })
const emit = defineEmits(['select', 'close'])
const { demo, user } = session.account
const key = 'azhu-history:' + JSON.stringify([!!demo, user.schoolId, user.userId, user.stid])
const prefs = ref({})
const warning = ref('')
try { prefs.value = JSON.parse(localStorage.getItem(key)) || {} }
catch { warning.value = '无法读取本机的会话设置。' }

const records = ref([])
const cursor = ref(null)
const busy = ref(false)
const error = ref('')
const menu = ref(null)
const target = ref(null)
const name = ref('')
const deleting = ref(false)
let version = 0
async function refresh(more = false) {
  const current = ++version
  busy.value = true
  error.value = ''
  try {
    const result = await get('/ai/conversations', { beforeId: more ? cursor.value : undefined })
    if (current !== version) return
    records.value = more ? [...records.value, ...rows(result)] : rows(result)
    cursor.value = result.nextBeforeId
  } catch (e) {
    if (current === version) error.value = e.message
  } finally {
    if (current === version) busy.value = false
  }
}
defineExpose({ refresh })
refresh()

const visible = computed(() => {
  // Keep pinned summaries visible even when they belong to an older page.
  const items = new Map()
  for (const pref of Object.values(prefs.value)) {
    if (pref.pin) items.set(String(pref.pin.id), pref.pin)
  }
  for (const item of records.value) items.set(String(item.id), item)
  return [...items.values()].filter(item => !prefs.value[item.id]?.hidden)
    .sort((a,b) => (prefs.value[b.id]?.pinnedAt || 0) - (prefs.value[a.id]?.pinnedAt || 0))
})
const title = item => prefs.value[item.id]?.name || item.title || '新对话'
function save(id, changes) {
  const next = { ...prefs.value, [id]: { ...prefs.value[id], ...changes } }
  try { localStorage.setItem(key, JSON.stringify(next)) }
  catch { warning.value = '保存失败，请检查浏览器的本地存储权限或剩余空间。'; return false }
  prefs.value = next
  warning.value = ''
  menu.value = null
  return true
}
function pin(item) {
  const { id, title, updatedAt } = item
  save(id, prefs.value[id]?.pin ? { pin:null, pinnedAt:0 } : { pin:{ id,title,updatedAt }, pinnedAt:Date.now() })
}
function edit(item, remove = false) {
  menu.value = null
  target.value = item
  name.value = title(item)
  deleting.value = remove
}
function confirm() {
  if (props.locked || (!deleting.value && !name.value.trim())) return
  const id = target.value.id
  if (!save(id, deleting.value ? { hidden:true, pin:null, name:null } : { name:name.value.trim() })) return
  target.value = null
  if (deleting.value && String(id) === props.active) emit('select', null)
}
</script>

<template>
  <aside class="card history" aria-label="历史聊天记录" @keydown.esc="menu=null" @click="menu=null">
    <header><History :size="18"/>历史记录<button aria-label="收起历史记录" @click="emit('close')"><X :size="18"/></button></header>
    <div class="list">
      <div v-for="item in visible" :key="item.id" class="record" :class="{current:String(item.id)===active}">
        <button class="open" :disabled="locked" @click="emit('select',item.id)">
          <span><Pin v-if="prefs[item.id]?.pin" :size="13"/>{{ title(item) }}</span>
          <small>{{ timeLabel(item.updatedAt) }}</small>
        </button>
        <button class="more" :disabled="locked" :aria-label="'管理 '+title(item)" :aria-expanded="menu===item.id" @click.stop="menu=menu===item.id?null:item.id"><Ellipsis :size="18"/></button>
        <MotionCollapse :open="menu===item.id">
          <div class="actions">
            <button @click="edit(item)"><PencilLine :size="16"/>重命名</button>
            <button @click="pin(item)"><component :is="prefs[item.id]?.pin ? PinOff : Pin" :size="16"/>{{ prefs[item.id]?.pin ? '取消置顶' : '置顶' }}</button>
            <button class="remove" @click="edit(item,true)"><Trash2 :size="16"/>删除</button>
          </div>
        </MotionCollapse>
      </div>
      <p v-if="error" class="error">{{ error }} <button class="text-button" @click="refresh(!!cursor)">重试</button></p>
      <p v-else-if="busy" class="state">正在加载…</p>
      <p v-else-if="!visible.length && !cursor" class="state">暂无历史对话</p>
      <button v-if="cursor && !busy && !error" class="text-button older" @click="refresh(true)">加载更多</button>
    </div>
    <small :class="{error:warning}">{{ warning || '会话管理仅在此浏览器生效' }}</small>
    <Modal v-if="target" :title="deleting?'删除对话？':'重命名对话'" @close="target=null">
      <form class="form" @submit.prevent="confirm">
        <p v-if="deleting">将从当前浏览器的历史记录中移除「{{ title(target) }}」。服务器仍保留这段对话。</p>
        <label v-else>对话名称<input v-model="name" autofocus required maxlength="100"></label>
        <p v-if="warning" class="error">{{ warning }}</p>
        <div class="toolbar">
          <button type="button" class="button" @click="target=null">取消</button>
          <button class="button primary" :class="{danger:deleting}" :disabled="locked || (!deleting && !name.trim())">{{ deleting?'确认删除':'保存' }}</button>
        </div>
      </form>
    </Modal>
  </aside>
</template>

<style scoped>
.history { display:flex; flex-direction:column; min-height:0; overflow:hidden }
header, .actions button { display:flex; gap:10px; align-items:center }
header { padding:20px; border-bottom:1px solid var(--line); font-weight:700 }
header button { display:none; margin-left:auto }
header button,.record button { background:transparent; border:0; color:inherit }
.list { padding:10px; overflow:auto; flex:1 }
.record { display:grid; grid-template-columns:minmax(0,1fr) 36px; align-items:center; border-radius:12px; margin-bottom:5px }
.record:hover,.actions button:hover,.more:hover { background:#f3f5fa }
.current,.current:hover { background:#ebf1ff; color:var(--blue) }
.open { padding:12px; text-align:left; min-width:0 }
.open span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:600 }
.open svg { margin-right:5px }
small { display:block; color:#65748e; margin-top:5px; font-size:12px }
.history > small { padding:14px 18px; border-top:1px solid var(--line) }
.more { height:34px; border-radius:10px }
.record > :deep(.motion-fold) { grid-column:1/-1 }
.actions { background:white; padding:5px; margin:0 6px 8px; border:1px solid var(--line); border-radius:12px; color:#192742; box-shadow:0 4px 14px #2236590b }
.actions button { padding:9px 12px; width:100%; border-radius:7px }
.record .remove { color:#bf3535 }
.danger { background:#b82c36; color:white; border:0 }
.form p { overflow-wrap:anywhere }
@media(max-width:800px) {
  .history { display:none }
  .history.expanded { display:flex; position:absolute; inset:0; z-index:3 }
  header button { display:flex }
}
@media(max-width:800px) and (prefers-reduced-motion:no-preference) {
  .history {
    position:absolute; inset:0; z-index:3; translate:-16px; opacity:0; pointer-events:none;
    transition:translate var(--motion-panel) var(--ease-standard), opacity var(--motion-normal),
               display var(--motion-panel) allow-discrete;
  }
  .history.expanded { translate:0; opacity:1; pointer-events:auto }
  @starting-style { .history.expanded { translate:-16px; opacity:0 } }
}
</style>
