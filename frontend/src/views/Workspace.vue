<script setup>
import { computed, ref, watch } from 'vue'
import { get, session } from '../api'
import { rows, teachersOf, useLoad } from '../shared'
import { workspaces } from '../roles'

const role = session.account.user.role
const page = ref(1)
const termId = ref('')
const terms = useLoad(() => role, async () => {
  const list = rows(await get('/academic/terms'))
  termId.value = (list.find(item => item.current) ?? list[0])?.id ?? ''
  return list
}, [])
watch(termId, () => { page.value = 1 })
const list = useLoad([termId, page], () => {
  if (!termId.value) return null
  return get(role === 1 ? '/academic/offerings' : '/academic/my-offerings', {
    termId: termId.value, page: page.value, size: 20,
  })
})
const entries = computed(() => rows(list.data.value))
</script>

<template>
  <div class="page-head split">
    <h1>{{ workspaces[role].label }}</h1>
    <select v-model="termId" aria-label="学期">
      <option v-for="term in terms.data.value" :key="term.id" :value="term.id">{{ term.name }}</option>
    </select>
  </div>
  <LoadState :busy="terms.busy.value || list.busy.value" :error="terms.error.value || list.error.value"
    :empty="!entries.length" message="本学期暂无课程"
    @retry="terms.error.value ? terms.load() : list.load()">
    <section class="card">
      <article v-for="item in entries" :key="item.id" class="split school-row">
        <strong>{{ item.courseName }}</strong>
        <span class="muted">{{ teachersOf(item) }}</span>
      </article>
    </section>
    <Pager v-model:page="page" :result="list.data.value"/>
  </LoadState>
</template>
<style scoped>
.school-row { padding: 18px 0 }
.school-row + .school-row { border-top: 1px solid var(--line) }
</style>
