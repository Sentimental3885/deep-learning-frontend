<script setup>
import { ref } from 'vue'
import { useLoad } from '../shared'
import { schoolRanking } from './api'
import Panel from './Panel.vue'
const props = defineProps({ refresh:Number, selected:Number })
defineEmits(['select'])
const columns = { userCount:'用户', offeringCount:'开课', assignmentCount:'作业', submissionCount:'提交' }
const page = ref(1)
const sortBy = ref('userCount')
const state = useLoad([page,sortBy,() => props.refresh], () => schoolRanking({ page:page.value, sortBy:sortBy.value }))
function sort(key) {
  sortBy.value = key
  page.value = 1
}
</script>
<template>
  <Panel title="学校排行 · 全平台" :state="state">
    <template #tools>
      <div class="choices">
        <button v-for="(name,key) in columns" :key="key" :aria-pressed="sortBy===key" @click="sort(key)">
          {{ name }}{{ sortBy===key ? ' ↓' : '' }}
        </button>
      </div>
    </template>
    <template #default="{result:{schools}}">
      <p v-if="!schools.items.length">本页暂无学校</p>
      <div v-for="(s,i) in schools.items" :key="s.schoolId" class="school-row">
        <b>{{ (schools.page-1)*schools.size+i+1 }}</b>
        <button class="text-button" :aria-pressed="s.schoolId===selected" @click="$emit('select',s.schoolId)">{{ s.schoolName }}</button>
        <RouterLink :to="{ path:'/super-admin/schools', query:{ schoolId:s.schoolId } }">管理</RouterLink>
        <div class="scale"><i :style="{ width:100*s[sortBy]/(schools.items[0][sortBy] || 1)+'%' }"/></div>
        <div class="counts">
          <span v-for="(label,key) in columns" :key="key" :class="{chosen:key===sortBy}">{{ label }} {{ s[key] }}</span>
        </div>
      </div>
      <Pager v-model:page="page" :result="schools"/>
    </template>
  </Panel>
</template>
