<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, BookOpen, Search } from 'lucide-vue-next'
import { get } from '../api'
import { assignmentTarget, coursePath, rows, titleOf, useLoad } from '../shared'
const route = useRoute()
const router = useRouter()
const query = ref(route.query.q ?? '')
const kind = ref('')
const page = ref(1)
watch(() => route.query.q, value => { query.value = value ?? ''; page.value = 1 })
watch(kind, () => { page.value = 1 })
const { data, busy, error, load } = useLoad([() => route.query.q, kind, page], () =>
  route.query.q ? get('/search', { q: route.query.q, type: kind.value, page: page.value }) : null)
function search() {
  router.replace({ path: '/search', query: { q: query.value.trim() } })
}
function target(item) {
  if (item.type === 'ASSIGNMENT') return assignmentTarget(item)
  return coursePath(item.offeringId ?? item.id)
}
</script>
<template>
  <div class="page-head split">
    <h1>搜索结果</h1>
  </div>
  <section class="card padded">
    <form class="toolbar section-head" @submit.prevent="search">
      <input v-model="query" aria-label="搜索关键词" placeholder="输入课程名或作业名">
      <select v-model="kind" aria-label="搜索范围"><option value="">全部</option><option value="COURSE">课程</option><option value="ASSIGNMENT">作业</option></select>
      <button class="button primary"><Search :size="17"/>搜索</button>
    </form>
    <LoadState :busy="busy" :error="error" :retain="rows(data).length > 0" skeleton="load-lines"
      :empty="!rows(data).length" message="没有找到匹配的课程或作业" @retry="load">
      <RouterLink v-for="item in rows(data)" :key="item.type + '-' + item.id" :to="target(item)" class="line split question-row">
        <span class="toolbar"><BookOpen :size="18"/> {{ titleOf(item) }}</span>
        <span class="toolbar muted">{{ item.type === 'ASSIGNMENT' ? '作业' : '课程' }} <ArrowUpRight :size="17"/></span>
      </RouterLink>
      <Pager v-model:page="page" :result="data"/>
    </LoadState>
  </section>
</template>
