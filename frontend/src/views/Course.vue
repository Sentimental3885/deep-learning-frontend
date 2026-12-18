<script setup>
import MotionCollapse from '../MotionCollapse.vue'
import { vFolderSize, vPanelMotion } from '../motion'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, FileText, MessageCircle, Plus } from 'lucide-vue-next'
import AttachmentDownload from '../AttachmentDownload.vue'
import CourseReader from '../CourseReader.vue'
import Practice from '../Practice.vue'
import AskQuestion from '../AskQuestion.vue'
import QuestionBody from '../QuestionBody.vue'
import { get } from '../api'
import { assignmentPath, coursePath, rows, statusText, teachersOf, timeLabel, titleOf, useLoad } from '../shared'
const route = useRoute()
const router = useRouter()
const offeringId = computed(() => route.params.offeringId)
const base = computed(() => '/academic/offerings/' + offeringId.value)
const tab = computed(() => ['materials', 'qa'].includes(route.query.tab) ? route.query.tab : 'assignments')
const assignmentType = computed(() => route.query.type === 'GROUP' ? 'GROUP' : 'INDIVIDUAL')
const materials = [['SYLLABUS', '课程大纲'], ['SLIDES', '课程 PPT'], ['QUESTION_BANK', '题库']]
const materialType = computed(() => materials.some(([key]) => key === route.query.type) ? route.query.type : 'SYLLABUS')
const page = ref(1)
const ask = ref(false)
const status = ref('')
watch([offeringId,tab],()=>{ ask.value=false; status.value='' })
watch(status,()=>{ page.value=1 })
const course = useLoad(base, () => get(base.value))
watch([offeringId, tab, assignmentType, materialType], () => { page.value = 1 })
const list = useLoad([base, tab, assignmentType, materialType, page, status], () => {
  const query = { page: page.value, size: 20 }
  if (tab.value === 'assignments') return get(base.value + '/assignments', { ...query, type: assignmentType.value })
  if (tab.value === 'materials') return get(base.value + '/materials', { ...query, type: materialType.value })
  return get(base.value + '/questions', { ...query, status:status.value })
})
const materialAttachments = ref({})
watch([list.data, list.busy, base, tab], async ([result, loading, path, section], _, onCleanup) => {
  materialAttachments.value = {}
  if (loading || section !== 'materials') return
  let active = true
  onCleanup(() => { active = false })
  const missing = rows(result).filter(item => !Array.isArray(item.attachments))
  for (let index = 0; index < missing.length && active; index += 4) {
    await Promise.all(missing.slice(index, index + 4).map(async item => {
      try {
        const record = await get(path + '/materials/' + item.id)
        if (active) materialAttachments.value[item.id] = record?.attachments ?? []
      } catch {
        if (active) materialAttachments.value[item.id] = null
      }
    }))
  }
}, { immediate: true })
const filesOf = item => item.attachments ?? materialAttachments.value[item.id]
const faqs = useLoad([base, tab], () => tab.value === 'qa' ? get(base.value + '/faqs') : [])
const detailId = computed(() => tab.value === 'qa' ? route.query.question : tab.value === 'materials' ? route.query.material : null)
const detail = useLoad([base, tab, detailId], () => detailId.value ? get(base.value + '/' + (tab.value === 'qa' ? 'questions' : 'materials') + '/' + detailId.value) : null)
function link(nextTab, extra = {}) {
  return { path: coursePath(offeringId.value), query: { term: route.query.term ?? course.data.value?.termId, tab: nextTab, ...extra } }
}
function closeDetail() {
  router.replace(link(tab.value, tab.value === 'materials' ? { type: materialType.value } : {}))
}
async function published(id) {
  ask.value=false
  status.value=''
  page.value=1
  await router.push(link('qa',{question:id}))
  await list.load()
}
const current = detail.data
const bank = computed(()=>materialType.value==='QUESTION_BANK')
const practice = computed(()=> {
  const questions=current.value?.questions
  return Array.isArray(questions) && questions.length && questions.every(q=>q?.prompt && Array.isArray(q.options) &&
    q.options.length>1 && Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.options.length) ? questions : []
})
function preview(item) {
  return link('materials',{type:materialType.value,material:item.id})
}
function filterQuestions(value) {
  if(detailId.value) closeDetail()
  status.value=value
}
function downloadText(item) {
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob(['\uFEFF',item.title,'\n\n',item.description||'', '\n',item.knowledgePoints || ''],{type:'text/plain;charset=utf-8'}))
  a.href=url
  a.download=item.title+'.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
</script>
<template>
  <RouterLink :to="{ path: '/courses', query: { term: route.query.term ?? course.data.value?.termId } }" class="back"><ArrowLeft :size="17"/>我的课程</RouterLink>
  <LoadState :busy="course.busy.value" :error="course.error.value" @retry="course.load">
    <div class="compact-head"><h1>{{ titleOf(course.data.value) }}</h1><p class="muted">{{ teachersOf(course.data.value) }} · {{ course.data.value?.termName }}</p></div>
    <nav v-panel-motion="list.busy.value" class="folders" aria-label="课程板块">
      <RouterLink v-for="[key, label, color] in [['assignments','课程作业','sand'],['materials','课程资料','sage'],['qa','课程答疑','lilac']]" :key="key" :class="[color, { active: tab === key }]" :to="link(key)">{{ label }}</RouterLink>
    </nav>
    <div class="card folder-body" :class="'section-' + tab"
      v-folder-size="{ key: tab + ':' + (route.query.type ?? ''), busy: list.busy.value }">
      <div class="folder-content">
        <template v-if="tab === 'assignments'">
          <div class="split section-head"><h2>{{ assignmentType === 'GROUP' ? '小组作业' : '个人作业' }}</h2><span class="muted">{{ list.data.value?.total ?? rows(list.data.value).length }} 项</span></div>
          <LoadState :busy="list.busy.value" :error="list.error.value" :empty="!rows(list.data.value).length" message="暂无发布的作业" @retry="list.load">
            <div v-for="item in rows(list.data.value)" :key="item.id" class="line split">
              <div><h3>{{ item.title }}</h3><p class="muted">{{ timeLabel(item.dueAt) }} 截止 <template v-if="item.groupSummary"> · {{ item.groupSummary.completedTasks ?? 0 }} / {{ item.groupSummary.totalTasks ?? 0 }} 项分工已完成</template></p></div>
              <div class="toolbar"><span class="pill" :class="item.submissionStatus?.toLowerCase()">{{ statusText(item.submissionStatus) }}</span>
                <span v-if="assignmentType === 'GROUP' && item.groupSummary == null" class="muted">尚未分组</span>
                <RouterLink v-else class="button" :to="{ path: assignmentPath(offeringId, item.id) + (item.feedbackAvailable || item.submissionStatus === 'GRADED' ? '/feedback' : assignmentType === 'GROUP' ? '/tasks' : ''), query: { term: route.query.term ?? course.data.value?.termId } }">{{ item.feedbackAvailable || item.submissionStatus === 'GRADED' ? '查看反馈' : assignmentType === 'GROUP' ? '查看分工' : item.submissionStatus === 'NOT_SUBMITTED' && Date.parse(item.dueAt) > Date.now() ? '去提交' : '查看作业' }}<ArrowRight :size="16"/></RouterLink>
              </div>
            </div>
          </LoadState>
        </template>
        <template v-else-if="tab === 'materials'">
          <div class="split section-head">
            <h2>{{ materials.find(([type]) => type === materialType)[1] }}</h2>
            <small>共 {{ list.data.value?.total ?? rows(list.data.value).length }} {{ bank?'套':'份' }}</small>
          </div>
          <LoadState :busy="list.busy.value" :error="list.error.value" :empty="!rows(list.data.value).length" message="暂无发布的课程资料" @retry="list.load">
            <article v-for="item in rows(list.data.value)" :key="item.id" class="line resource">
              <RouterLink class="resource-main" :to="preview(item)">
                <span class="resource-icon" :class="materialType"><FileText :size="24"/></span>
                <div>
                  <small v-if="item.teachingWeek">第 {{ item.teachingWeek }} 周</small>
                  <small v-else-if="item.questionCount!=null">{{ item.questionCount }} 道题</small>
                  <h3>{{ item.title }}</h3>
                  <p class="muted">{{ item.description }}</p>
                </div>
              </RouterLink>
              <div class="toolbar">
                <RouterLink class="button read-action" :to="preview(item)">{{ bank ? '进入练习' : '预览' }} <ArrowRight :size="15"/></RouterLink>
                <AttachmentDownload v-if="filesOf(item)?.length===1" :file="filesOf(item)[0]" context="MATERIAL" :record-id="Number(item.id)"/>
                <RouterLink v-else-if="filesOf(item)?.length>1" :to="preview(item)" class="button">{{ filesOf(item).length }} 个附件</RouterLink>
                <small v-else-if="filesOf(item)===undefined">读取附件中…</small>
                <small v-else-if="filesOf(item)===null">请进入详情重试</small>
                <button v-else-if="item.description" class="button" @click="downloadText(item)">下载简介</button>
              </div>
            </article>
          </LoadState>
        </template>
        <template v-else>
          <div class="columns qa-columns">
            <section>
              <div class="split section-head"><h2>课程提问</h2><button class="button primary" @click="ask = true"><Plus :size="17"/>我要提问</button></div>
              <div class="toolbar question-filters">
                <button v-for="[key,label] in [['','全部'],['PENDING','待回复'],['ANSWERED','已回复']]" :key="key" :aria-pressed="status===key" @click="filterQuestions(key)">{{ label }}</button>
              </div>
              <LoadState :busy="list.busy.value" :error="list.error.value" :empty="!rows(list.data.value).length && !detailId" message="还没有课程提问" @retry="list.load">
                <MotionCollapse :open="!!(detailId && !rows(list.data.value).some(item => String(item.id) === detailId))">
                  <div class="question-detail">
                    <LoadState :busy="detail.busy.value" :error="detail.error.value" @retry="detail.load">
                      <div class="split"><h3>{{ detail.data.value?.title }}</h3><button class="text-button" @click="closeDetail">收起</button></div>
                      <QuestionBody v-if="current" :key="current.id" :question="current"/>
                    </LoadState>
                  </div>
                </MotionCollapse>
                <div v-for="item in rows(list.data.value)" :key="item.id" class="question-item">
                  <RouterLink class="line split question-row" :aria-expanded="detailId === String(item.id)" :to="link('qa', detailId === String(item.id) ? {} : { question: item.id })">
                    <div><h3>{{ item.title }}</h3><p class="muted">{{ item.authorName }} · {{ timeLabel(item.createdAt) }} <template v-if="item.attachments?.length"> · {{ item.attachments.length }} 个附件</template></p></div>
                    <span class="pill" :class="{ answered: item.status === 'ANSWERED' }">{{ item.status === 'ANSWERED' ? '已回复' : '待回复' }}</span>
                  </RouterLink>
                  <MotionCollapse :open="detailId === String(item.id)">
                    <div class="question-detail">
                      <LoadState :busy="detail.busy.value" :error="detail.error.value" @retry="detail.load">
                        <QuestionBody v-if="current" :key="current.id" :question="current"/>
                      </LoadState>
                    </div>
                  </MotionCollapse>
                </div>
              </LoadState>
            </section>
            <aside class="faq">
              <h2 class="toolbar"><MessageCircle :size="19"/>常见答疑</h2>
              <LoadState :busy="faqs.busy.value" :error="faqs.error.value" :empty="!rows(faqs.data.value).length" message="暂无常见答疑" @retry="faqs.load">
                <details v-for="item in rows(faqs.data.value)" :key="item.id"><summary>{{ item.title }}</summary><p class="prewrap">{{ item.answer }}</p></details>
              </LoadState>
            </aside>
          </div>
        </template>
        <Pager v-model:page="page" :result="list.data.value"/>
      </div>
    </div>
    <nav v-panel-motion="list.busy.value" v-if="tab !== 'qa'" class="folders bottom-folders" aria-label="内容分类">
      <template v-if="tab === 'assignments'">
        <RouterLink v-for="[key, label] in [['INDIVIDUAL','个人作业'],['GROUP','小组作业']]" :key="key" class="sand" :class="{ active: assignmentType === key }" :to="link('assignments', { type: key })">{{ label }}</RouterLink>
      </template>
      <template v-else>
        <RouterLink v-for="[key, label] in materials" :key="key" class="sage" :class="{ active: materialType === key }" :to="link('materials', { type: key })">{{ label }}</RouterLink>
      </template>
    </nav>
  </LoadState>
  <AskQuestion v-if="ask" :key="base" :base="base" @close="ask=false" @published="published"/>
  <Modal v-if="detailId && tab==='materials'" class="course-reader" :title="bank?'题库练习':'资料预览'" @close="closeDetail">
    <LoadState :busy="detail.busy.value" :error="detail.error.value" @retry="detail.load">
      <template v-if="current">
        <h3>{{ current.title }}</h3>
        <p v-if="current.description" class="muted prewrap">{{ current.description }}</p>
        <Practice v-if="practice.length" :key="base+detailId" :questions="practice" :bank="base+'/'+detailId"/>
        <template v-else-if="bank">
          <p v-if="current.knowledgePoints">{{ [].concat(current.knowledgePoints).join('、') }}</p>
          <p class="muted">该题集暂未提供在线题目。{{ current.attachments?.length?'可打开下方附件练习。':'' }}</p>
        </template>
        <CourseReader v-if="current.attachments?.length && !practice.length" :key="current.id" :files="current.attachments" context="MATERIAL" :record-id="Number(detailId)"/>
        <AttachmentDownload v-for="file in practice.length ? current.attachments : []" :key="file.uploadId" :file="file" context="MATERIAL" :record-id="Number(detailId)"/>
        <button v-if="!current.attachments?.length && current.description" class="button" @click="downloadText(current)">下载简介</button>
      </template>
    </LoadState>
  </Modal>
</template>
<style>
.modal.course-reader{width:min(820px,calc(100vw - 30px));max-width:calc(100vw - 30px)}
.course-reader .modal-body{grid-template-columns:minmax(0,1fr)}
.section-materials.folder-body{min-height:0}
.resource,.resource-main{display:flex;align-items:center;gap:16px}
.resource{flex-wrap:wrap;padding:18px 0}
.resource-main{flex:1 1 290px;min-width:0;overflow-wrap:anywhere}
.resource-main h3{margin:3px 0}
.resource-main:hover h3{color:#457049;text-decoration:underline}
.resource-icon{flex:none;display:grid;place-items:center;width:48px;height:56px;border-radius:8px 16px 8px 8px;background:#e8f1e4;color:#446741}
.resource-icon.SLIDES{background:#f9eade;color:#a6542a}
.resource-icon.QUESTION_BANK{background:#ebe8fa;color:#69519d}
.button.read-action{background:#405f47;color:white;border-color:#405f47}
.question-filters{margin-bottom:12px}
.question-filters button{background:transparent;border:0;border-radius:20px;padding:6px 14px;font-size:.86rem;color:#635778}
.question-filters [aria-pressed=true]{background:#ede7f7;font-weight:700}
.question-item+.question-item{border-top:1px solid var(--line)}
.question-row h3,.question-detail h3,.course-reader h3{overflow-wrap:anywhere}
.qa-columns{align-items:start}
.faq summary{cursor:pointer}
</style>
