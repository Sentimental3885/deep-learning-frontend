<script setup>
import { computed, ref } from 'vue'
import { get, patch, post, put } from '../api'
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
const nextLeader = ref('')
const editing = ref(null)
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
  nextLeader.value = ''
  editing.value = null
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
const members = computed(() => (group.value?.members ?? []).map(member => ({
  ...member, tasks: tasks.data.value.filter(task => task.assigneeUserId === member.userId),
})))
async function changeLeader() {
  await run(async () => {
    await put(path + '/' + selected.value + '/leader', { newLeaderUserId:nextLeader.value })
    nextLeader.value = ''
    await groups.load()
  })
}
async function saveEdit() {
  await run(async () => {
    const { id, title, assigneeUserId } = editing.value
    await patch(path + '/' + selected.value + '/tasks/' + id, { title:title.trim(), assigneeUserId })
    editing.value = null
    await Promise.all([tasks.load(), groups.load()])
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
      <div class="split">
        <h3>{{ group.name }} · {{ group.members.length }} 人</h3>
        <form v-if="group.members.length" class="staff-actions" @submit.prevent="changeLeader">
          <select v-model="nextLeader" aria-label="选择新组长" required :disabled="saving">
            <option value="" disabled>选择新组长</option>
            <option v-for="m in group.members" :key="m.userId" :value="m.userId" :disabled="m.userId === group.leaderUserId">{{ m.name }}{{ m.userId === group.leaderUserId ? '（现任组长）' : '' }}</option>
          </select>
          <button class="button" :disabled="saving || !nextLeader">设置组长</button>
        </form>
      </div>
      <form v-if="group.submissionStatus === 'NOT_SUBMITTED' && unassigned.length" class="staff-actions" @submit.prevent="add">
        <select v-model="memberId" aria-label="添加成员" required>
          <option disabled value="">{{ group.members.length ? '选择学生' : '首位成员将成为组长' }}</option>
          <option v-for="item in unassigned" :key="item.userId" :value="item.userId">{{ item.name }} · {{ item.stid }}</option>
        </select>
        <button class="button" :disabled="saving">添加成员</button>
      </form>
      <LoadState :busy="tasks.busy.value" :error="tasks.error.value" @retry="tasks.load">
        <p class="muted">{{ members.length ? '按成员查看分工，进度由当前负责人的上传成果自动计算。' : '请先添加小组成员。' }}</p>
        <div v-for="member in members" :key="member.userId" class="staff-row member">
          <div><strong>{{ member.name }}</strong> <span v-if="member.userId === group.leaderUserId" class="pill">组长</span>
            <p class="muted">{{ member.tasks.length ? member.tasks.length + ' 项任务' : '暂未分工' }}</p>
          </div>
          <div>
            <div v-for="task in member.tasks" :key="task.id" class="task-line">
              <form v-if="editing?.id === task.id" class="staff-actions" @submit.prevent="saveEdit">
                <input v-model.trim="editing.title" maxlength="128" required aria-label="修改任务名称" :disabled="saving">
                <select v-model="editing.assigneeUserId" aria-label="改派负责人" :disabled="saving">
                  <option v-for="m in group.members" :key="m.userId" :value="m.userId">{{ m.name }}</option>
                </select>
                <button class="button primary" :disabled="saving || !editing.title.trim()">保存</button>
                <button type="button" class="button" :disabled="saving" @click="editing = null">取消</button>
              </form>
              <template v-else>
                <span>{{ task.title }}</span>
                <span class="pill" :class="{ answered: task.status === 'COMPLETED' }">{{ task.status === 'COMPLETED' ? '已完成' : '待提交' }}</span>
                <button class="text-button" :disabled="saving || !!editing" @click="editing = { ...task }; actionError = ''">编辑分工</button>
              </template>
            </div>
          </div>
        </div>
      </LoadState>
      <form v-if="group.members.length" class="staff-actions" @submit.prevent="assign">
        <input v-model.trim="taskTitle" required maxlength="128" placeholder="任务名称" aria-label="任务名称">
        <select v-model="assignee" required aria-label="负责人"><option disabled value="">负责人</option>
          <option v-for="m in group.members" :key="m.userId" :value="m.userId">{{ m.name }}</option>
        </select>
        <button class="button" :disabled="saving || !taskTitle.trim()">新增分工</button>
      </form>
    </section>
  </LoadState>
</template>
<style scoped>
.group-panel { display:grid; gap:16px; padding:20px; background:var(--surface); border-radius:12px; border-left:4px solid var(--blue); margin-top:20px }
.member { display:grid; grid-template-columns:minmax(120px,22%) 1fr; gap:12px }
.task-line { display:flex; align-items:center; gap:12px; padding:6px 0; flex-wrap:wrap }
.task-line > span:first-child { flex:1; overflow-wrap:anywhere }
@media(max-width:640px) { .member { grid-template-columns:1fr } }
</style>
