<script setup>
import ThemeSwitch from '../ThemeSwitch.vue'
import { vPanelMotion, vReveal } from '../motion'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, BookOpen, ListTree, Plus, Save, Star } from 'lucide-vue-next'
import { get, post, put } from '../api'
import { markdown, rows, timeLabel, useAction, useLoad } from '../shared'
const route = useRoute()
const router = useRouter()
const base = computed(() => '/learning/notebooks/' + route.params.notebookId + '/notes')
const noteId = computed(() => route.params.noteId)
const page = ref(1)
const mode = ref('edit')
const side = ref('list')
const draft = ref(null)
const saved = ref(null)
const title = ref('')
const creating = ref(false)
const feedback = ref('')
const modes = [['edit', '编辑'], ['source', '源码'], ['read', '阅读'], ['split', '双栏']]
const wordCount = computed(() => draft.value?.content?.trim().length ?? 0)
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(saved.value))
const headings = computed(() => (draft.value?.content ?? '').split('\n').map((text, index) => ({ text, index })).filter(row => /^#{1,6}\s+/.test(row.text)))
const { saving, actionError, run } = useAction()
const books = useLoad(() => route.params.notebookId, async () => {
  for (let page = 1; ; page++) {
    const list = await get('/learning/notebooks', { page, size: 100 })
    const book = rows(list).find(item => String(item.id) === route.params.notebookId)
    if (book || !list?.total || page * list.size >= list.total || !rows(list).length) return book ?? null
  }
})
const notes = useLoad([base, page], () => get(base.value, { page: page.value, size: 30 }))
const note = useLoad([base, noteId], () => noteId.value ? get(base.value + '/' + noteId.value) : null)
function applyNote(value) {
  const fields = value ? { title: value.title, content: value.content ?? '', version: value.version, starred: Boolean(value.starred) } : null
  draft.value = fields ? { ...fields } : null
  saved.value = fields
}
watch(note.data, value => {
  if (String(value?.id) === noteId.value || !noteId.value) applyNote(value)
})
watch([base, noteId], () => {
  applyNote(null)
  feedback.value = ''
  actionError.value = ''
})
const noteLink = id => '/notebooks/' + route.params.notebookId + '/' + id
async function save() {
  if (!dirty.value) return true
  if (saving.value || !noteId.value) return false
  return run(async () => {
    if (!draft.value?.title.trim()) throw new Error('请填写笔记标题。')
    try {
      const updated = await put(base.value + '/' + noteId.value, { ...draft.value, title: draft.value.title.trim() })
      note.data.value = updated
      applyNote(updated)
      feedback.value = '已保存'
      await notes.load()
    } catch (error) {
      if (error.status === 409) throw new Error('笔记已有更新版本。请先复制当前内容，再重新打开笔记。')
      throw error
    }
  })
}
async function addNote() {
  if (dirty.value && !await save()) return
  let id
  const result = await run(async () => {
    if (!title.value.trim()) throw new Error('请填写笔记标题。')
    const entry = await post(base.value, { title: title.value.trim(), content: '' })
    id = entry.id
    creating.value = false
    title.value = ''
    if (page.value === 1) await notes.load()
    else page.value = 1
  })
  if (result) await router.push(noteLink(id))
}
onBeforeRouteLeave(() => save())
onBeforeRouteUpdate((to, from) => to.path === from.path || save())
function beforeUnload(event) {
  if (dirty.value) event.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onUnmounted(() => window.removeEventListener('beforeunload', beforeUnload))
const editor = ref()
const preview = ref()
function jump(row) {
  if (mode.value === 'read' || mode.value === 'split') {
    const index = headings.value.indexOf(row)
    preview.value?.querySelectorAll('h1,h2,h3,h4,h5,h6')[index]?.scrollIntoView({ block: 'start' })
  } else if (editor.value) {
    const start = draft.value.content.split('\n').slice(0, row.index).join('\n').length + (row.index ? 1 : 0)
    editor.value.focus()
    editor.value.setSelectionRange(start, start + row.text.length)
  }
}
</script>
<template>
  <div class="notebook-editor">
    <header class="notebook-top split">
      <div class="toolbar"><RouterLink to="/learning/notebooks" class="button"><ArrowLeft :size="17"/>返回笔记本</RouterLink><span class="toolbar"><BookOpen :size="19"/>{{ books.data.value?.courseName ?? '课程笔记本' }}</span></div>
      <div class="toolbar"><ThemeSwitch/><button class="button primary" :aria-busy="saving && dirty" :disabled="!dirty || saving" @click="save"><Save :size="17"/>保存笔记</button></div>
    </header>
    <div class="notebook-workspace">
      <aside v-reveal="side" class="note-sidebar">
        <nav class="segment" aria-label="笔记导航"><button :class="{ active: side === 'list' }" @click="side = 'list'">目录</button><button :class="{ active: side === 'outline' }" @click="side = 'outline'"><ListTree :size="16"/>大纲</button></nav>
        <template v-if="side === 'list'">
          <button class="button" @click="creating = true; actionError = ''"><Plus :size="17"/>新建笔记</button>
          <LoadState :busy="notes.busy.value" :error="notes.error.value" :empty="!rows(notes.data.value).length" message="还没有笔记" @retry="notes.load">
            <RouterLink v-for="item in rows(notes.data.value)" :key="item.id" :to="noteLink(item.id)" class="note-link" :class="{ selected: String(item.id) === noteId }">
              <strong><Star v-if="item.starred" :size="14"/> {{ item.title }}</strong><small>{{ timeLabel(item.updatedAt) }}</small>
            </RouterLink>
          </LoadState>
          <Pager v-model:page="page" :result="notes.data.value"/>
        </template>
        <template v-else>
          <p v-if="!headings.length" class="muted">当前笔记没有标题大纲</p>
          <button v-for="row in headings" :key="row.index" class="outline-link" @click="jump(row)">{{ row.text.replace(/^#+\s*/, '') }}</button>
        </template>
      </aside>
      <main class="note-main">
        <p v-if="actionError && !creating" class="error" role="alert">{{ actionError }}</p>
        <LoadState :busy="note.busy.value" :error="note.error.value" :empty="!draft" message="从目录选择一篇笔记，或新建笔记。" @retry="note.load">
          <div class="split note-heading">
            <input v-model="draft.title" class="note-title" aria-label="笔记标题" :disabled="saving">
            <button class="icon-button" :aria-label="draft.starred ? '取消星标' : '标为星标'" :aria-pressed="draft.starred" :disabled="saving" @click="draft.starred = !draft.starred"><Star :size="22" :fill="draft.starred ? '#f0bc52' : 'none'"/></button>
          </div>
          <nav v-panel-motion class="segment" aria-label="笔记模式"><button v-for="[key,label] in modes" :key="key" :class="{ active: mode === key }" @click="mode = key">{{ label }}</button></nav>
          <div class="note-content" :class="{ 'note-split': mode === 'split' }">
            <textarea v-show="mode !== 'read'" ref="editor" v-model="draft.content" :class="{ source: mode === 'source' || mode === 'split' }" :disabled="saving" aria-label="笔记正文" placeholder="写下你的笔记，支持 Markdown"/>
            <article v-if="mode === 'read' || mode === 'split'" ref="preview" class="prose" v-html="markdown(draft.content)"/>
          </div>
          <footer class="split note-footer">
            <span>{{ wordCount }} 字</span>
            <span role="status" :class="{ 'note-saved': !dirty && feedback }">{{ dirty ? (saving ? '正在保存…' : '有未保存的修改') : feedback || timeLabel(note.data.value?.updatedAt) }}</span>
          </footer>
        </LoadState>
      </main>
    </div>
    <Modal v-if="creating" title="新建笔记" :locked="saving" @close="creating = false">
      <form class="form" @submit.prevent="addNote"><label>标题<input v-model.trim="title" required></label><p v-if="actionError" class="error">{{ actionError }}</p><button class="button primary" :disabled="saving || !title.trim()">创建笔记</button></form>
    </Modal>
  </div>
</template>
