<script setup>
import { withProgress } from '../groupProgress'
import FeedbackList from '../FeedbackList.vue'
import { vPanelMotion } from '../motion'
import { computed, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, CheckCircle2, Clock3, FolderOpen, Plus, Upload, Users } from 'lucide-vue-next'
import AttachmentList from '../AttachmentList.vue'
import UploadZone from '../UploadZone.vue'
import { api, get, patch, post, put, removeDraft, requestId, session } from '../api'
import { assignmentPath, coursePath, idOf, person, rows, statusText, timeLabel, useAction, useLoad } from '../shared'
const route = useRoute()
const router = useRouter()
const path = computed(() => assignmentPath(route.params.offeringId, route.params.assignmentId))
const base = computed(() => '/academic/offerings/' + route.params.offeringId + '/assignments/' + route.params.assignmentId)
const record = useLoad(base, async () => {
  const assignment = await get(base.value)
  const group = assignment.type === 'GROUP' ? await get(base.value + '/my-group') : null
  return { assignment, group }
})
const assignment = computed(() => record.data.value?.assignment)
const group = computed(() => record.data.value?.group)
const isGroup = computed(() => assignment.value?.type === 'GROUP')
const groupBase = computed(() => group.value ? base.value + '/groups/' + group.value.id : '')
const panel = computed(() => ['tasks', 'shared', 'final', 'formal', 'feedback'].includes(route.params.panel)
  ? route.params.panel : isGroup.value ? 'tasks' : 'final')
const myId = computed(() => session.account?.user?.userId)
const leader = computed(() => !!group.value && group.value.leaderUserId === myId.value)
const expired = ref(false)
watch(() => assignment.value?.dueAt, (dueAt, _, onCleanup) => {
  const deadline = Date.parse(dueAt)
  let timer
  function checkDeadline() {
    clearTimeout(timer)
    const remaining = deadline - Date.now()
    expired.value = remaining <= 0
    if (remaining > 0) timer = setTimeout(checkDeadline, Math.min(remaining, 2147483647))
  }
  checkDeadline()
  document.addEventListener('visibilitychange', checkDeadline)
  onCleanup(() => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', checkDeadline)
  })
}, { immediate: true })
const maySubmit = computed(() => (!isGroup.value || leader.value) && assignment.value?.canSubmit !== false && !expired.value)
const submissionPath = computed(() => isGroup.value ? groupBase.value + '/submission' : base.value + '/my-submission')
// 旧接口的 status 可手动填写，按全部共享成果核对，不能只看当前页。
const progress = useLoad([groupBase, panel], async () => {
  const url = groupBase.value
  if (!url) return null
  const list = rows(await get(url + '/tasks'))
  const files = []
  for (let page = 1; list.length; page++) {
    const result = await get(url + '/artifacts', { page, size: 50 })
    const items = rows(result)
    files.push(...items)
    if (!items.length || !result.total || files.length >= result.total) break
  }
  return withProgress(list, files)
})
const completed = computed(() => tasks.value.filter(task => task.status === 'COMPLETED').length)
const work = useLoad([record.data, panel], async () => {
  if (!assignment.value || (isGroup.value && !group.value)) return null
  const key = panel.value
  if (key === 'feedback') {
    const [submission, feedback] = await Promise.all([get(submissionPath.value), get(base.value + '/my-feedback')])
    return { submission, feedback }
  }
  if (!isGroup.value) return { submission: await get(submissionPath.value) }
  if (key === 'tasks' || key === 'shared') return null
  return { submission: await get(submissionPath.value) }
})
const artifactPage = ref(1)
const artifactChoices = useLoad([groupBase, artifactPage, panel, leader], () => {
  if (!groupBase.value || !['shared','final','formal'].includes(panel.value) || (panel.value !== 'shared' && !leader.value)) return null
  return get(groupBase.value + '/artifacts', { page: artifactPage.value, size: 20 })
})
const artifacts = computed(() => rows(artifactChoices.data.value))
const removal = ref(null)
function confirmRemoval(artifact, file) {
  removal.value = { id: artifact.id, name: file.filename ?? file.originalFilename ?? '成果附件' }
  actionError.value = ''
  dialog.value = 'remove'
}
async function removeArtifact() {
  const { id } = removal.value
  const removed = await write(async () => {
    try {
      await api(groupBase.value + '/artifacts/' + id, { method: 'DELETE' })
    } catch (error) {
      if (error.status === 409) throw new Error('该文件已被正式提交引用，无法移除。')
      if (error.status === 403) throw new Error('只有上传者本人或现任组长可以移除该文件。')
      if (error.status === 404) throw new Error('该共享文件已不存在或无法访问。')
      throw error
    }
  }, '文件已从共享空间移除。', async () => {
    await progress.load()
    if (artifacts.value.length === 1 && artifactPage.value > 1) artifactPage.value--
    else await artifactChoices.load()
  })
  if (removed) await closeDialog()
}
watch(panel, () => { artifactPage.value = 1 })
const tasks = computed(() => progress.data.value ?? [])
const owned = computed(() => tasks.value.filter(task => task.assigneeUserId === myId.value))
const submission = computed(() => work.data.value?.submission)
const finalFiles = ref([])
const finalPending = ref(false)
const sharedFiles = ref([])
const sharedPending = ref(false)
const description = ref('')
const chosen = ref([])
const success = ref('')
const { saving, actionError, run } = useAction()
const dialog = ref('')
const taskTitle = ref('')
const assignee = ref('')
const leaderId = ref('')
const sharedTask = ref('')
let lastAttempt
const lastPayload = ref(null)
const viewLink = key => ({ path: path.value + '/' + key, query: route.query })

async function clearFiles(files) {
  const ids = [...new Set(files.value.map(file => file.id))]
  files.value = []
  await Promise.allSettled(ids.map(removeDraft))
}
async function closeDialog() {
  const previous = dialog.value
  dialog.value = ''
  if (previous === 'remove') {
    removal.value = null
    actionError.value = ''
  }
  if (previous === 'share') await clearFiles(sharedFiles)
}
async function guardNavigation(to, from) {
  if (!session.account || to.path === from.path) return true
  if (saving.value || finalPending.value || sharedPending.value) return false
  if ((description.value.trim() || finalFiles.value.length || chosen.value.length || sharedFiles.value.length) &&
      !window.confirm('离开后将清空尚未提交的内容。确定离开？')) return false
  await Promise.all([clearFiles(finalFiles), clearFiles(sharedFiles)])
  description.value = ''
  chosen.value = []
  success.value = ''
  lastPayload.value = null
  lastAttempt = null
  dialog.value = ''
  return true
}
onBeforeRouteLeave(guardNavigation)
onBeforeRouteUpdate(guardNavigation)
function write(action, message, refresh = record.load) {
  success.value = ''
  return run(async () => {
    await action()
    success.value = message
    await refresh()
    if (groupBase.value && refresh === record.load) await progress.load()
  })
}
function selectArtifact(id, event) {
  if (event.target.checked) chosen.value = [...chosen.value, id]
  else chosen.value = chosen.value.filter(value => value !== id)
}
async function submitFinal() {
  const result = await write(async () => {
    if (!maySubmit.value || Date.parse(assignment.value.dueAt) <= Date.now()) throw new Error('当前无法提交，请检查截止时间和小组权限。')
    const payload = { description: description.value.trim(), uploadIds: [...new Set(finalFiles.value.map(file => file.id))] }
    if (isGroup.value) payload.artifactIds = [...chosen.value]
    const attachmentCount = payload.uploadIds.length + (payload.artifactIds?.length ?? 0)
    if ((!payload.description && !attachmentCount) || attachmentCount > 3) throw new Error('请填写提交说明或添加附件，最多 3 个附件。')
    const serialized = JSON.stringify(payload)
    if (lastPayload.value !== serialized) {
      lastAttempt = requestId()
      lastPayload.value = serialized
    }
    await post(submissionPath.value, { clientRequestId: lastAttempt, ...payload })
    finalFiles.value = []
    description.value = ''
    chosen.value = []
    lastPayload.value = null
    lastAttempt = null
  }, '作业已提交。', async () => {
    await work.load()
  })
  if (result) {
    dialog.value = ''
    if (isGroup.value && panel.value === 'formal') {
      const message = success.value
      if (!await router.replace(viewLink('final'))) success.value = message
    }
  }
}
async function addTask() {
  if (await write(() => post(groupBase.value + '/tasks', { title: taskTitle.value.trim(), assigneeUserId: Number(assignee.value) }), '已新增分工。')) {
    taskTitle.value = ''
    dialog.value = ''
  }
}
async function changeAssignee(task, event) {
  const id = Number(event.target.value)
  event.target.value = task.assigneeUserId
  await write(() => patch(groupBase.value + '/tasks/' + task.id + '/assignee', { assigneeUserId: id }), '分工已更新。')
}

async function transfer() {
  if (await write(() => put(groupBase.value + '/leader', { newLeaderUserId: Number(leaderId.value) }), '组长已移交。')) dialog.value = ''
}
async function share() {
  if (await write(async () => {
    const file = sharedFiles.value[0]
    if (!file) throw new Error('请选择一个成果附件。')
    await post(groupBase.value + '/artifacts', { taskId: Number(sharedTask.value), uploadId: file.id })
    sharedFiles.value = []
  }, '成果已上传，全组成员可查看。', async () => {
    await progress.load()
    if (panel.value === 'shared') {
      if (artifactPage.value === 1) await artifactChoices.load()
      else artifactPage.value = 1
    }
  })) dialog.value = ''
}
const taskName = artifact => tasks.value.find(task => task.id === artifact.taskId)?.title ?? artifact.taskTitle ?? '小组成果'
</script>
<template>
  <RouterLink class="back" :to="{ path: coursePath(route.params.offeringId), query: { term: route.query.term ?? assignment?.termId, tab: 'assignments', type: isGroup ? 'GROUP' : 'INDIVIDUAL' } }"><ArrowLeft :size="17"/>课程作业</RouterLink>
  <LoadState :busy="record.busy.value" :error="record.error.value" @retry="record.load">
    <div class="compact-head split">
      <div><h1>{{ assignment?.title }}</h1><p class="muted">{{ isGroup ? '小组作业' : '个人作业' }} · {{ timeLabel(assignment?.dueAt) }} 截止</p></div>
      <RouterLink v-if="panel !== 'feedback' && assignment?.feedbackAvailable" class="button" :to="viewLink('feedback')">查看反馈</RouterLink>
      <RouterLink v-if="panel === 'feedback'" class="button" :to="viewLink(isGroup ? 'final' : 'submission')">返回提交</RouterLink>
    </div>
    <div v-if="expired" class="deadline-notice" role="status">
      <Clock3 :size="20" aria-hidden="true"/>
      <div><strong>本次作业已截止，无法再提交。</strong>
        <p v-if="isGroup">共享空间中的文件仅供组内协作，不算作正式提交。</p>
      </div>
    </div>
    <p v-if="success" class="good" role="status">{{ success }}</p>
    <p v-if="actionError && !dialog" class="error" role="alert">{{ actionError }}</p>
    <p v-if="isGroup && !group" class="state card">老师还没有为你分配小组。</p>
    <template v-else>
      <div v-if="isGroup" class="group-head card split">
        <div class="toolbar"><Users :size="22"/><div><h3>{{ group.name }}</h3><p class="muted">组长 {{ person(group.members?.find(member => idOf(member) === group.leaderUserId)) }}<template v-if="progress.data.value && !progress.busy.value"> · {{ completed }} / {{ tasks.length }} 项分工已完成</template> · {{ statusText(group.submissionStatus) }}</p></div></div>
        <button v-if="leader && group.members?.length > 1" class="button" @click="dialog = 'leader'; actionError = ''">移交组长</button>
      </div>
      <nav v-panel-motion="work.busy.value" v-if="isGroup" class="folders" aria-label="小组作业操作">
        <RouterLink v-for="[key,label,color] in [['tasks','小组分工','sand'],['shared','共享空间','sage'],['final','总提交','lilac']]" :key="key" :to="viewLink(key)" :class="[color, { active: panel === key || key === 'final' && panel === 'formal' }]">{{ key === 'final' && (!leader || expired) ? '提交记录' : label }}</RouterLink>
      </nav>
      <p v-if="progress.error.value" class="error" role="alert">分工加载失败，{{ progress.error.value }} <button class="text-button" @click="progress.load">重试</button></p>
      <LoadState :busy="work.busy.value || (['tasks','shared'].includes(panel) && progress.busy.value)" :error="work.error.value" @retry="work.load">
        <section v-if="isGroup && panel === 'tasks'" class="card padded">
          <div class="split section-head"><h2>小组分工</h2><button v-if="leader" class="button primary" @click="dialog = 'task'; actionError = ''"><Plus :size="17"/>新增任务</button></div>
          <p class="muted">负责人上传对应成果后自动完成，移除最后一份成果后恢复待提交。小组作业仍需组长总提交。</p>
          <div class="table-scroll">
            <table v-if="tasks.length">
              <thead><tr><th>任务</th><th>负责人</th><th>进度</th></tr></thead>
              <tbody>
                <tr v-for="task in tasks" :key="task.id">
                  <td>{{ task.title }}</td>
                  <td>
                    <select v-if="leader" :value="task.assigneeUserId" :disabled="saving" :aria-label="task.title + '负责人'" @change="changeAssignee(task, $event)">
                      <option v-for="member in group.members" :key="idOf(member)" :value="idOf(member)">{{ person(member) }}</option>
                    </select>
                    <span v-else>{{ person(group.members?.find(member => idOf(member) === task.assigneeUserId)) }}</span>
                  </td>
                  <td>
                    <span class="pill" :class="{ answered: task.status === 'COMPLETED' }">{{ task.status === 'COMPLETED' ? '已完成' : '待提交' }}</span>
                    <button v-if="task.assigneeUserId === myId" class="text-button" style="margin-left:12px" :disabled="saving" @click="sharedTask = task.id; dialog = 'share'; actionError = ''">{{ task.status === 'COMPLETED' ? '补充成果' : '上传成果' }}</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-else-if="!progress.error.value" class="muted">暂无小组分工</p>
          </div>
          <div class="toolbar footer-actions">
            <RouterLink class="button" :to="viewLink('shared')"><FolderOpen :size="17"/>进入共享空间</RouterLink>
            <RouterLink v-if="leader" class="button primary" :to="viewLink('final')">{{ expired ? '查看提交记录' : '去总提交' }}</RouterLink>
          </div>
        </section>
        <section v-else-if="isGroup && panel === 'shared'" class="card padded">
          <div class="split section-head">
            <h2>共享空间</h2>
            <button class="button primary" :disabled="!owned.length" @click="dialog = 'share'; sharedTask = owned[0].id; actionError = ''"><Upload :size="17"/>上传成果</button>
          </div>
          <p v-if="!owned.length" class="muted">分配给自己的任务可上传成果。</p>
          <LoadState :busy="artifactChoices.busy.value && !artifacts.length" :error="artifactChoices.error.value" @retry="artifactChoices.load">
            <FeedbackList :inert="artifactChoices.busy.value" :aria-busy="artifactChoices.busy.value">
              <div v-for="artifact in artifacts" :key="artifact.id" class="artifact">
                <p class="muted">{{ taskName(artifact) }} · {{ person(group.members?.find(member => idOf(member) === artifact.uploaderUserId)) }} · {{ timeLabel(artifact.createdAt) }}</p>
                <AttachmentList :files="artifact.attachment ? [artifact.attachment] : []" context="GROUP_ARTIFACT" :record-id="artifact.id">
                  <template #actions="{ file }">
                    <button v-if="leader || artifact.uploaderUserId === myId" class="button remove-artifact" :disabled="saving" @click="confirmRemoval(artifact, file)">移除</button>
                  </template>
                </AttachmentList>
              </div>
            </FeedbackList>
            <LoadState v-if="!artifacts.length" empty message="暂无共享成果"/>
          </LoadState>
          <Pager v-model:page="artifactPage" :result="artifactChoices.data.value"/>
        </section>
        <div v-else class="columns submission-columns">
          <section class="card padded requirements">
            <h2>作业要求</h2>
            <p v-if="isGroup && panel === 'formal'" class="muted">代表 {{ group.name }} 提交 · {{ person(session.account?.user) }}</p>
            <p class="prewrap">{{ assignment?.requirements || '暂无补充要求' }}</p>
            <template v-if="assignment?.submissionInstructions"><h3>提交说明</h3><p class="prewrap">{{ assignment.submissionInstructions }}</p></template>
            <template v-if="assignment?.gradingInstructions"><h3>评分说明</h3><p class="prewrap">{{ assignment.gradingInstructions }}</p></template>
            <p v-if="assignment?.maxScore != null" class="muted">满分 {{ assignment.maxScore }}</p>
          </section>
          <section class="card padded">
            <template v-if="panel === 'feedback'">
              <h2>评分与反馈</h2>
              <div v-if="work.data.value?.feedback">
                <p class="score"><strong>{{ work.data.value.feedback.score }}</strong> / {{ work.data.value.feedback.maxScore }}</p>
                <p class="prewrap">{{ work.data.value.feedback.comment || '暂无文字评语' }}</p>
                <small class="muted">{{ timeLabel(work.data.value.feedback.publishedAt) }} 发布</small>
              </div>
              <p v-else class="muted">评分暂未发布。</p>
            </template>
            <div v-if="submission" class="submitted">
              <h2 class="toolbar"><CheckCircle2 :size="20"/>提交记录</h2>
              <p class="muted">{{ timeLabel(submission.submittedAt) }} 提交<span v-if="isGroup && submission.submitterUserId"> · {{ person(group.members?.find(member => idOf(member) === submission.submitterUserId)) }}</span></p>
              <p class="prewrap">{{ submission.description }}</p>
              <AttachmentList :files="submission.attachments" context="SUBMISSION" :record-id="submission.id"/>
            </div>
            <template v-else-if="expired">
              <h2>提交记录</h2>
              <p class="muted">{{ isGroup ? '本组未在截止前正式提交作业。' : '你未在截止前提交作业。' }}</p>
            </template>
            <template v-else-if="panel !== 'feedback'">
              <div class="split section-head">
                <h2>{{ isGroup ? (leader ? panel === 'formal' ? '小组作业正式提交' : '小组总提交' : '小组提交记录') : '提交个人作业' }}</h2>
                <RouterLink v-if="isGroup && maySubmit && panel === 'final'" class="button" :to="viewLink('formal')">进入正式提交页</RouterLink>
                <RouterLink v-if="isGroup && panel === 'formal'" class="button" :to="viewLink('tasks')">查看小组分工</RouterLink>
              </div>
              <form v-if="maySubmit" class="form" @submit.prevent="dialog = 'submit'; actionError = ''">
                <label v-if="!isGroup || panel === 'formal'">提交说明<textarea v-model="description" rows="4" placeholder="可填写说明，说明或附件至少提供一项"/></label>
                <div v-if="isGroup" class="artifact-picker">
                  <h3>从共享空间选择</h3>
                  <LoadState :busy="artifactChoices.busy.value" :error="artifactChoices.error.value" :empty="!artifacts.length" message="暂无可选成果" @retry="artifactChoices.load">
                    <label v-for="artifact in artifacts" :key="artifact.id" class="check">
                      <input type="checkbox" :checked="chosen.includes(artifact.id)" :disabled="finalPending || (!chosen.includes(artifact.id) && chosen.length + finalFiles.length >= (panel === 'final' ? 1 : 3))" @change="selectArtifact(artifact.id, $event)">
                      {{ artifact.attachment?.filename ?? artifact.attachment?.originalFilename ?? '成果附件' }}
                    </label>
                  </LoadState>
                  <Pager v-model:page="artifactPage" :result="artifactChoices.data.value"/>
                </div>
                <UploadZone v-model="finalFiles" v-model:pending="finalPending" :limit="(isGroup && panel === 'final' ? 1 : 3) - chosen.length" :disabled="saving"/>
                <button class="button primary" :disabled="saving || finalPending || (!description.trim() && !finalFiles.length && !chosen.length)">提交作业</button>
              </form>
              <p v-else class="muted">{{ isGroup && !leader ? '等待组长汇总并提交。' : '当前已无法提交这份作业。' }}</p>
            </template>
          </section>
        </div>
      </LoadState>
    </template>
  </LoadState>
  <Modal v-if="dialog === 'task'" title="新增分工" :locked="saving" @close="closeDialog">
    <form class="form" @submit.prevent="addTask">
      <label>任务名称<input v-model.trim="taskTitle" required></label>
      <label>负责人<select v-model="assignee" required><option value="" disabled>选择组员</option><option v-for="member in group.members" :key="idOf(member)" :value="idOf(member)">{{ person(member) }}</option></select></label>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p><button class="button primary" :aria-busy="saving" :disabled="saving || !taskTitle.trim()">保存分工</button>
    </form>
  </Modal>
  <Modal v-if="dialog === 'leader'" title="移交组长" :locked="saving" @close="closeDialog">
    <form class="form" @submit.prevent="transfer">
      <p>移交后，新组长负责调整分工和总提交。</p>
      <label>新组长<select v-model="leaderId" required><option value="" disabled>选择组员</option><option v-for="member in group.members?.filter(item => idOf(item) !== myId)" :key="idOf(member)" :value="idOf(member)">{{ person(member) }}</option></select></label>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p><button class="button primary" :aria-busy="saving" :disabled="saving">确认移交</button>
    </form>
  </Modal>
  <Modal v-if="dialog === 'share'" title="上传阶段成果" :locked="saving || sharedPending" @close="closeDialog">
    <form class="form" @submit.prevent="share">
      <label>对应任务<select v-model="sharedTask" required><option v-for="task in owned" :key="task.id" :value="task.id">{{ task.title }}</option></select></label>
      <UploadZone v-model="sharedFiles" v-model:pending="sharedPending" :limit="1" :disabled="saving"/>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p><button class="button primary" :aria-busy="saving" :disabled="saving || sharedPending || !sharedFiles.length">上传到共享空间</button>
    </form>
  </Modal>
  <Modal v-if="dialog === 'remove'" title="从共享空间移除文件？" :locked="saving" @close="closeDialog">
    <div class="form">
      <p class="removal-message">移除后，小组成员将无法再从共享空间下载「{{ removal.name }}」。原始文件会保留。</p>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <div class="toolbar">
        <button class="button" :disabled="saving" @click="closeDialog">取消</button>
        <button class="button remove-artifact" :disabled="saving" @click="removeArtifact">{{ saving ? '正在移除…' : '确认移除' }}</button>
      </div>
    </div>
  </Modal>
  <Modal v-if="dialog === 'submit'" title="确认提交作业" :locked="saving" @close="closeDialog">
    <p v-if="expired" role="alert">本次作业已截止，无法再提交。</p>
    <p v-else>提交后将生成正式记录。请确认说明和附件已核对。</p>
    <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
    <button class="button primary" :aria-busy="saving" :disabled="saving || expired" @click="submitFinal">{{ saving ? '正在提交…' : '确认提交' }}</button>
  </Modal>
</template>

<style scoped>
.deadline-notice {
  display:flex;
  gap:10px;
  align-items:flex-start;
  padding:14px 18px;
  border-radius:12px;
  border:1px solid #e9c696;
  background:#fff7e8;
  color:#854310;
}
.deadline-notice p { margin:4px 0 0; font-size:14px }
html[data-theme=dark] .deadline-notice { background:#362c21; border-color:#775735; color:#ffd59b }
</style>
