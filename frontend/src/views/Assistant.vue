<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUp, ArrowUpRight, History, Plus } from 'lucide-vue-next'
import AzhuMascot from '../AzhuMascot.vue'
import ChatHistory from '../ChatHistory.vue'
import { vReveal } from '../motion'
import { get, post, requestId, session } from '../api'
import { useMascotTips } from '../mascotTips'
import { rows, timeLabel, useAction, useLoad } from '../shared'
import { chatMarkdown } from '../chatMarkdown'
const route = useRoute()
const router = useRouter()
const active = ref(route.query.chat ?? '')
const input = ref('')
const messages = ref([])
const before = ref(null)
const historyPanel = ref()
const showHistory = ref(false)
const pendingQuestion = ref(null)
const turns = computed(() => pendingQuestion.value ? [...messages.value, pendingQuestion.value] : messages.value)
const latestReply = ref(null)
const thread = ref()
const compose = ref()
const prompts = useLoad(() => true, () => get('/ai/quick-prompts'), [])
let settingConversation = false
const loaded = useLoad(active, async () => active.value && !settingConversation
  ? get('/ai/conversations/' + active.value + '/messages') : null)
const { saving, actionError, run } = useAction()
const { tip, show: greetAzhu, dismiss: closeTip, hold: holdTip, resume: resumeTip } = useMascotTips([
  { label: '作业没头绪？一起拆步骤', question: '你能帮我把这份作业要求拆成几个可执行的步骤吗？' },
  { label: '想先排个学习计划？', question: '能帮我做一个这周的学习和作业计划吗？' },
  { label: '复习从哪里开始？', question: '能根据我接下来发的课程资料，帮我列一份复习提纲吗？' },
], () => !showHistory.value && !messages.value.length && !pendingQuestion.value && !input.value.trim() && !saving.value, 3200)
let attempt
watch(() => route.query.chat, value => {
  if (!settingConversation) active.value = value ?? ''
})
watch(active, () => {
  if (settingConversation) return
  messages.value = []
  before.value = null
  pendingQuestion.value = null
  latestReply.value = null
  input.value = ''
  actionError.value = ''
  attempt = null
})
async function scrollEnd() {
  await nextTick()
  if (thread.value) thread.value.scrollTop = thread.value.scrollHeight
}
async function fillQuestion(question) {
  input.value = question
  closeTip()
  await nextTick()
  compose.value?.focus()
}
watch(loaded.data, async value => {
  if (pendingQuestion.value) return
  messages.value = rows(value)
  before.value = value?.nextBeforeId ?? null
  await scrollEnd()
})
function onEnter(event) {
  if (event.isComposing || event.keyCode === 229 || event.shiftKey) return
  event.preventDefault()
  if (!event.repeat && !saving.value && !loaded.busy.value && !loaded.error.value) send()
}
function resizeInput() {
  const el = compose.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = el.scrollHeight + 'px'
}
watch(input, resizeInput, { flush: 'post' })
async function select(id) {
  showHistory.value = false
  if (active.value === String(id ?? '') && !id) {
    input.value = ''
    attempt = null
    actionError.value = ''
    return
  }
  await router.replace({ path: '/ai', query: id ? { chat: String(id) } : {} })
}
async function loadOlder() {
  if (!before.value) return
  await run(async () => {
    const id = active.value
    const result = await get('/ai/conversations/' + id + '/messages', { beforeId: before.value })
    if (active.value !== id || !thread.value) return
    const anchor = thread.value.querySelector('.chat-turn')
    const top = anchor?.getBoundingClientRect().top
    messages.value = [...rows(result), ...messages.value]
    before.value = result.nextBeforeId
    await nextTick()
    if (anchor?.isConnected) thread.value.scrollTop += anchor.getBoundingClientRect().top - top
  })
}
async function send() {
  await run(async () => {
    const content = input.value.trim()
    if (!content) return
    if (content.length > 4000) throw new Error('问题最多 4000 个字符。')
    if (attempt?.content !== content || attempt?.conversation !== active.value) {
      attempt = { content, conversation: active.value, id: requestId() }
    }
    const request = attempt
    pendingQuestion.value = { clientRequestId: request.id, question: content, waiting: true }
    await scrollEnd()
    try {
      if (!request.conversation) {
        const record = await post('/ai/conversations')
        if (request !== attempt || !thread.value) return
        settingConversation = true
        try {
          request.conversation = String(record.id)
          active.value = request.conversation
          await router.replace({ path: '/ai', query: { chat: active.value } })
        } finally {
          settingConversation = false
        }
      }
      const answer = await post('/ai/conversations/' + request.conversation + '/messages', { clientRequestId: request.id, content })
      if (request !== attempt) return
      if (answer.status === 'FAILED') throw new Error('生成回复失败，请使用当前问题重试。')
      if (answer.status === 'PENDING') throw new Error('助手仍在生成回复，请稍后重试。')
      const existing = messages.value.findIndex(item => item.id === answer.id)
      latestReply.value = answer.id
      if (existing < 0) messages.value.push({ ...answer, clientRequestId: request.id })
      else messages.value[existing] = answer
      input.value = ''
      attempt = null
    } catch (error) {
      if (request !== attempt) return
      if (error.code === 40908) throw new Error('已有回复正在生成，请稍后用当前问题重试。')
      if (error.code === 50302) throw new Error('服务端尚未配置 DeepSeek，暂时无法生成回复。')
      throw error
    } finally {
      historyPanel.value?.refresh()
      const el = thread.value
      // Follow only when reading at the bottom. A long answer starts at its first line.
      const follow = !attempt && el && el.scrollHeight - el.scrollTop - el.clientHeight < 36
      pendingQuestion.value = null
      await nextTick()
      if (follow && el.isConnected && active.value === request.conversation) {
        const reply = el.querySelector('.chat-turn:last-child .chat-reply')
        if (reply) el.scrollTop += reply.getBoundingClientRect().top - el.getBoundingClientRect().top - 16
      }
    }
  })
  await nextTick()
  compose.value?.focus({ preventScroll: true })
}
</script>
<template>
  <div class="page-head split"><h1>AI 学习助手</h1>
    <div class="toolbar"><button class="button history-toggle" :aria-expanded="showHistory" @click="showHistory=!showHistory"><History :size="17"/>历史记录</button><button class="button primary" :disabled="saving" @click="select(null)"><Plus :size="17"/>新对话</button></div>
  </div>
  <div class="workspace">
    <ChatHistory ref="historyPanel" :class="{ expanded: showHistory }" :active="active" :locked="saving" @select="select" @close="showHistory=false"/>
    <section class="card chat">
    <div ref="thread" v-reveal="loaded.data.value" class="chat-thread">
      <div v-if="loaded.busy.value && !messages.length && !pendingQuestion && active" class="state load-pending" role="status">正在加载对话…</div>
      <LoadState v-else :error="loaded.error.value" @retry="loaded.load">
        <div v-if="!messages.length && !pendingQuestion" class="chat-welcome">
          <div class="azhu-stage" :class="{ 'azhu-speaking': tip }">
            <button class="azhu-greet" type="button" aria-label="和阿竹打招呼" :aria-expanded="Boolean(tip)" aria-controls="azhu-welcome-tip" :disabled="saving || Boolean(input.trim())" @click="greetAzhu">
              <AzhuMascot full/>
            </button>
            <div id="azhu-welcome-tip">
              <button v-if="tip" :key="tip.label" type="button" class="azhu-tip welcome-tip" @focus="holdTip" @blur="resumeTip" @click="fillQuestion(tip.question)">
                {{ tip.label }} <ArrowUpRight :size="14" aria-hidden="true"/>
              </button>
            </div>
          </div>
          <h2>今天想聊点什么？</h2>
          <p v-if="session.account?.demo" class="muted">演示会话使用示例回复。</p>
          <div class="prompts"><button v-for="prompt in prompts.data.value" :key="prompt" class="button" @click="fillQuestion(prompt)">{{ prompt }} <ArrowUpRight :size="15" aria-hidden="true"/></button></div>
          <p v-if="prompts.error.value" class="error">{{ prompts.error.value }} <button class="text-button" @click="prompts.load">重试</button></p>
        </div>
        <button v-if="before" class="button older" :disabled="saving" @click="loadOlder">加载较早的消息</button>
        <div v-for="message in turns" :key="message.clientRequestId ?? message.id" class="chat-turn"
          :class="{ sending: message.waiting, answered: message.id === latestReply }">
          <div class="chat-user prewrap">{{ message.question }}</div>
          <div class="chat-reply" :class="{ 'azhu-thinking': message.waiting }">
            <AzhuMascot class="reply-mascot"/>
            <p v-if="message.waiting" class="chat-answer muted" role="status">阿竹正在想<span class="thinking-dots" aria-hidden="true"><i/><i/><i/></span></p>
            <article v-else-if="message.answer" class="chat-answer prose" v-html="chatMarkdown(message.answer)"/>
            <p v-else class="chat-answer muted">{{ message.status === 'PENDING' ? '阿竹正在想…' : '这一条回复生成失败。' }}</p>
          </div>
        </div>
      </LoadState>
    </div>
    <form class="chat-form" @submit.prevent="send">
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <div class="chat-compose">
        <textarea ref="compose" v-model="input" :disabled="saving" maxlength="4000" rows="1" aria-label="向助手提问" placeholder="问问阿竹…" @keydown.enter="onEnter"/>
        <div class="composer-tools">
          <small>Enter 发送 · Shift + Enter 换行</small>
          <small>{{ input.length }} / 4000</small>
          <button class="button primary" :disabled="saving || loaded.busy.value || !!loaded.error.value || !input.trim()" aria-label="发送"><ArrowUp :size="19"/></button>
        </div>
      </div>
    </form>
    </section>
  </div>
</template>

<style scoped>
.workspace { display:grid; grid-template-columns:clamp(236px,22vw,298px) minmax(0,1fr); gap:18px; height:max(460px,calc(100dvh - var(--top) - 130px)) }
.chat { width:100%; max-width:none; min-height:0; height:100%; overflow:hidden }
.chat-thread { min-height:0; max-height:none; overscroll-behavior:contain }
.chat-answer :deep(.katex-display) { max-width:100%; overflow-x:auto; overflow-y:hidden; padding-block:3px; }
.chat-turn { grid-template-columns:minmax(0,1fr); overflow-wrap:anywhere }
.thinking-dots { display:inline-flex; gap:3px; margin-left:4px; vertical-align:middle }
.thinking-dots i { width:4px; height:4px; border-radius:50%; background:currentColor }
@media(prefers-reduced-motion:no-preference) {
  .chat-turn:is(.sending,.answered) .chat-user { animation:question-in var(--motion-panel) var(--ease-standard) }
  .answered .chat-answer { animation:reply-in var(--motion-panel) var(--ease-standard) }
  .thinking-dots i { animation:thinking 1.2s ease-in-out infinite }
  .thinking-dots i:nth-child(2) { animation-delay:120ms }
  .thinking-dots i:nth-child(3) { animation-delay:240ms }
}
@keyframes question-in { from { opacity:0; translate:0 7px } }
@keyframes reply-in { from { opacity:0; translate:-4px 3px } }
@keyframes thinking { 0%,45%,100% { translate:0; opacity:.5 } 22% { translate:0 -3px; opacity:1 } }
.chat-answer { overflow:auto }
.chat-form { border:0; padding:10px clamp(12px,2vw,26px) 18px }
.chat-compose { display:block; padding:12px 14px 9px; background:white; border-radius:18px; box-shadow:0 3px 14px #1826430a }
.chat-compose:focus-within { border-color:#87a4df; box-shadow:0 0 0 3px #315bc710 }
.chat-compose textarea { display:block; resize:none; min-height:40px; max-height:min(160px,22dvh); line-height:1.6; padding:2px; outline:none; box-shadow:none }
.composer-tools { display:flex; align-items:center; gap:12px; color:#64728a; font-size:14px }
.composer-tools small:nth-child(2) { margin-left:auto }
.composer-tools button { border-radius:50%; width:36px; height:36px; min-height:36px; padding:0 }
.history-toggle { display:none }
@media(max-width:800px) {
  .workspace { display:block; position:relative }
  .history-toggle { display:inline-flex }
  .page-head { gap:8px; margin-bottom:12px }
  .page-head h1 { font-size:21px }
  .toolbar .button { padding:6px 9px; font-size:13px }
}
@media(max-width:540px) { .composer-tools small:first-child { display:none } }
</style>
