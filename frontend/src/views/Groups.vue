<script setup>
import { computed, ref } from 'vue'
import { get, post, put } from '../api'
import { options } from '../staff'
import { useAction, useLoad } from '../shared'

const { base, assignment } = defineProps({ base:String, assignment:Object })
const path = base + '/assignments/' + assignment.id + '/groups'
const groups = useLoad(() => path, () => get(path), [])
const roster = useLoad(() => base, () => options(base + '/enrollments'), [])
const unassigned = computed(() => {
  const taken = new Set(groups.data.value.flatMap(group => group.members.map(member => member.userId)))
  return roster.data.value.filter(student => !taken.has(student.userId))
})
const name = ref('')
const selected = ref(null)
const group = computed(() => groups.data.value.find(item => item.id === selected.value))
const memberId = ref('')
const assignee = ref('')
const taskTitle = ref('')
const { saving, run, actionError } = useAction()
const tasks = useLoad(selected, () => selected.value ? get(path + '/' + selected.value + '/tasks') : [], [])
async function create() {
  await run(async () => {
    await post(path, { name:name.value.trim() })
    name.value = ''
    await groups.load()
  })
}
function select(id) {
  selected.value = id
  actionError.value = ''
  assignee.value = ''
  memberId.value = ''
  taskTitle.value = ''
}
async function add() {
  await run(async () => {
    await put(path + '/' + selected.value + '/members/' + memberId.value)
    memberId.value = ''
    await groups.load()
  })
}
async function assign() {
  await run(async () => {
    await post(path + '/' + selected.value + '/tasks', { title:taskTitle.value.trim(), assigneeUserId:assignee.value })
    taskTitle.value = ''
    await Promise.all([tasks.load(), groups.load()])
  })
}
</script>
<template>
  <form class="staff-actions" @submit.prevent="create">
    <input v-model.trim="name" aria-label="小组名称" placeholder="小组名称" maxlength="128" required>
    <button class="button primary" :disabled="saving">创建小组</button>
  </form>
  <p v-if="actionError" class="error">{{ actionError }}</p>
  <LoadState :busy="groups.busy.value || roster.busy.value" :error="groups.error.value || roster.error.value" @retry="groups.error.value ? groups.load() : roster.load()">
    <p class="muted">已建 {{ groups.data.value.length }} 组 · {{ unassigned.length }} 人未分组</p>
    <div class="staff-table"><table>
      <thead><tr><th>小组</th><th>成员</th><th>任务完成</th><th>操作</th></tr></thead>
      <tbody><tr v-for="item in groups.data.value" :key="item.id">
        <td>{{ item.name }}</td>
        <td>{{ item.members.map(member => member.name + (member.userId === item.leaderUserId ? '（组长）' : '')).join('、') || '暂无成员' }}</td>
        <td><progress v-if="item.totalTasks" :max="item.totalTasks" :value="item.completedTasks" aria-label="任务完成进度"/> {{ item.completedTasks }} / {{ item.totalTasks }}</td>
        <td><button class="text-button" :disabled="saving" @click="select(item.id)">成员与分工</button></td>
      </tr></tbody>
    </table></div>
    <section v-if="group" class="group-panel">
      <h3>{{ group.name }}</h3>
      <form v-if="group.submissionStatus === 'NOT_SUBMITTED' && unassigned.length" class="staff-actions" @submit.prevent="add">
        <select v-model="memberId" aria-label="添加成员" required>
          <option disabled value="">{{ group.members.length ? '选择学生' : '首位成员将成为组长' }}</option>
          <option v-for="item in unassigned" :key="item.userId" :value="item.userId">{{ item.name }} · {{ item.stid }}</option>
        </select>
        <button class="button" :disabled="saving">添加成员</button>
      </form>
      <LoadState :busy="tasks.busy.value" :error="tasks.error.value" @retry="tasks.load">
        <div v-for="task in tasks.data.value" :key="task.id" class="split staff-row">
          <strong>{{ task.title }}</strong>
          <span>{{ group.members.find(m => m.userId === task.assigneeUserId)?.name }} · {{ task.status === 'COMPLETED' ? '已完成' : '待完成' }}</span>
        </div>
      </LoadState>
      <form v-if="group.members.length" class="staff-actions" @submit.prevent="assign">
        <input v-model.trim="taskTitle" required maxlength="128" placeholder="任务名称" aria-label="任务名称">
        <select v-model="assignee" required aria-label="负责人"><option disabled value="">负责人</option>
          <option v-for="m in group.members" :key="m.userId" :value="m.userId">{{ m.name }}</option>
        </select>
        <button class="button" :disabled="saving">新增分工</button>
      </form>
    </section>
  </LoadState>
</template>
<style scoped>
.group-panel { display:grid; gap:16px; padding:20px; background:var(--surface); border-radius:12px; border-left:4px solid var(--blue); margin-top:20px }
</style>
