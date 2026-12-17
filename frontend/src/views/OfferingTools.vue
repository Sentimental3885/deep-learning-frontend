<script setup>
import { ref, watch } from 'vue'
import { get, put } from '../api'
import { rows, useAction, useLoad, weekdays } from '../shared'

const { offering, tab } = defineProps({ offering: Object, tab: String })
const emit = defineEmits(['close'])
const path = '/academic/offerings/' + offering.id + '/' + tab
const schedule = tab === 'schedule'
const slots = ref([])
const search = ref('')
const keyword = ref('')
const page = ref(1)
watch(keyword, () => { page.value = 1 }, { flush: 'sync' })
const { run, saving, actionError } = useAction()
const { data, busy, error, load } = useLoad([keyword, page], async () => {
  if (!schedule) return get(path, { keyword: keyword.value, page: page.value, size: 20 })
  const result = await get(path)
  slots.value = result.slots.map(slot => ({ ...slot }))
  return result
})
function add() {
  slots.value.push({ dayOfWeek: 1, startSection: 1, endSection: 2, startWeek: 1, endWeek: 16, weekPattern: 'ALL', classroom: '' })
}
async function save() {
  if (!slots.value.length && data.value.slots.length && !window.confirm('确认清空本课程的全部排课？')) return
  if (await run(() => put(path, { slots: slots.value }))) emit('close')
}
</script>
<template>
  <Modal :title="offering.courseName + (schedule ? ' · 排课' : ' · 选课名单')" :locked="saving" @close="emit('close')">
    <form v-if="!schedule" class="staff-actions" @submit.prevent="keyword = search.trim()">
      <input v-model="search" type="search" aria-label="搜索学生" placeholder="姓名或学号"><button class="button">查询</button>
    </form>
    <LoadState :busy="busy" :error="error" @retry="load">
      <form v-if="schedule" class="form" @submit.prevent="save">
        <fieldset v-for="(slot,i) in slots" :key="i" class="form">
          <legend>时段 {{ i+1 }}</legend>
          <div class="split">
            <select v-model="slot.dayOfWeek" aria-label="星期">
              <option v-for="(day,index) in weekdays" :key="day" :value="index + 1">{{ day }}</option>
            </select>
            <select v-model="slot.weekPattern" aria-label="周次规则">
              <option value="ALL">每周</option><option value="ODD">单周</option><option value="EVEN">双周</option>
            </select>
            <button type="button" class="text-button" @click="slots.splice(i,1)">移除</button>
          </div>
          <div class="split slot-range">
            <label>起始周<input v-model.number="slot.startWeek" type="number" min="1" max="53" required></label>
            <label>结束周<input v-model.number="slot.endWeek" type="number" :min="slot.startWeek" max="53" required></label>
            <label>起始节<input v-model.number="slot.startSection" type="number" min="1" max="12" required></label>
            <label>结束节<input v-model.number="slot.endSection" type="number" :min="slot.startSection" max="12" required></label>
          </div>
          <label>教室<input v-model.trim="slot.classroom" required maxlength="128"></label>
        </fieldset>
        <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
        <div class="split">
          <button type="button" class="button" :disabled="saving || slots.length >= 100" @click="add">添加时段</button>
          <button class="button primary" :disabled="saving">保存排课</button>
        </div>
      </form>
      <template v-else>
        <p>共 {{ data.total }} 名学生</p>
        <div v-for="item in rows(data)" :key="item.userId" class="split staff-row"><strong>{{ item.name }}</strong><span>{{ item.stid }}</span></div>
        <Pager v-model:page="page" :result="data"/>
      </template>
    </LoadState>
  </Modal>
</template>
<style scoped>
fieldset { border:1px solid var(--line); padding:12px; border-radius:10px; min-width:0 }
.slot-range { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)) }
fieldset label { min-width:0 }
@media(max-width:500px) { fieldset .split { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)) } }
</style>
