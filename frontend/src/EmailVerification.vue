<script setup>
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { MailCheck } from 'lucide-vue-next'
import { api, post, put, setAccount } from './api'
import Modal from './Modal.vue'

const props = defineProps({
  mode: String, masked: String, schools: Array, schoolId: [Number, String], stid: String,
})
const emit = defineEmits(['close', 'done'])
const router = useRouter()
const recover = props.mode === 'recover'
const change = props.mode === 'change'
const title = recover ? '找回密码' : change ? '换绑邮箱' : '绑定邮箱'
const school = ref(props.schoolId)
const student = ref(props.stid)
const email = ref('')
const password = ref('')
const repeat = ref('')
const code = ref('')
const step = ref('start')
const busy = ref(false)
const notice = ref('')
const error = ref('')
const seconds = ref(0)
const form = ref()
let timer
onUnmounted(() => clearInterval(timer))
function cooldown() {
  clearInterval(timer)
  const until = Date.now() + 60000
  seconds.value = 60
  timer = setInterval(() => {
    seconds.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    if (!seconds.value) clearInterval(timer)
  }, 1000)
}
const address = computed(() => email.value.trim().toLowerCase())
const identity = computed(() => ({ schoolId:Number(school.value), stid:student.value.trim(), email:address.value }))
const errors = {
  40101:'当前密码不正确。', 40020:'验证码错误或已失效，请核对或重新申请。',
  40021:'新邮箱不能与原邮箱相同。', 40940:'已绑定邮箱，请重新打开账号资料。',
  40941:'尚未绑定邮箱，请重新打开账号资料。', 40942:'该邮箱已被本校其他账号使用。',
  40907:'账号状态已变化，请重新登录。', 42900:'尝试次数过多，请稍后重试。',
  42901:'发送过于频繁，请稍后重试。', 50305:'邮箱验证暂不可用，请稍后再试。',
}
function move(target, message = '') {
  step.value = target
  notice.value = message
  error.value = code.value = password.value = repeat.value = ''
  nextTick(() => form.value?.querySelector('input,select')?.focus())
}
async function send() {
  if (recover) {
    const msg = await api('/auth/forgot-password/code', {
      method:'POST', public:true, returnMessage:true, body:identity.value,
    })
    move('verify', msg || '申请已受理，请查收已绑定邮箱。')
  } else if (!change) {
    await post('/auth/email/bind/code', { currentPassword:password.value, email:address.value })
    move('verify', '验证码已发送至 ' + address.value)
  } else if (step.value === 'start') {
    await post('/auth/email/change/old-code', { currentPassword:password.value })
    move('old', '验证码已发送至原邮箱 ' + props.masked)
  } else {
    await post('/auth/email/change/new-code', { oldCode:code.value, email:address.value })
    move('verify', '验证码已发送至新邮箱 ' + address.value)
  }
  cooldown()
}
async function finish() {
  if (recover) {
    if (Array.from(password.value).length < 12 || new TextEncoder().encode(password.value).length > 72) {
      throw new Error('新密码至少 12 个字符，UTF-8 编码不超过 72 字节。')
    }
    if (password.value !== repeat.value) throw new Error('两次输入的新密码不一致。')
    await api('/auth/reset-password', { public:true, method:'POST',
      body:{ ...identity.value, code:code.value, newPassword:password.value } })
    emit('done', identity.value)
  } else if (change) {
    await put('/auth/email', { email:address.value, code:code.value })
    setAccount(null)
    await nextTick()
    await router.replace({ path:'/login', query:{ emailChanged:'1' } })
  } else {
    await post('/auth/email/bind', { email:address.value, code:code.value })
    emit('done')
  }
}
async function submit(resend = false) {
  if (busy.value || (seconds.value && (resend || step.value === 'start'))) return
  busy.value = true
  error.value = ''
  try {
    if (recover && !student.value.trim()) throw new Error('请输入学工号。')
    if (step.value === 'verify' && !resend) await finish()
    else await send()
  } catch (failure) {
    // 原码验证成功后即被消费，新邮箱占用或发送失败也需从头开始。
    if (step.value === 'old' && failure.code !== 40020) {
      move('start', '请从原邮箱验证重新开始。')
    }
    error.value = errors[failure.code] || failure.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Modal :title="title" :locked="busy" @close="emit('close')">
      <form ref="form" class="form verification" @submit.prevent="submit()">
        <div class="hint">
          <MailCheck :size="21"/>
          <div>
            <p v-if="recover">请使用已绑定的邮箱。未绑定或收不到邮件时，请联系学校管理员。</p>
            <p v-else-if="change">先验证原邮箱 {{ masked }}，再验证新邮箱。换绑后所有设备需重新登录。无法访问原邮箱时请联系学校管理员。</p>
            <p v-else>验证当前密码后，我们会向你的邮箱发送验证码。</p>
          </div>
        </div>
        <p v-if="notice" role="status">{{ notice }}</p>
        <template v-if="step === 'start' && recover">
          <label>学校<select v-model="school" required :disabled="busy">
            <option value="" disabled>请选择学校</option>
            <option v-for="s in schools" :key="s.id" :value="s.id">{{ s.schoolName }}</option>
          </select></label>
          <label>学工号<input v-model.trim="student" autocomplete="username" required maxlength="64" :disabled="busy"></label>
        </template>
        <label v-if="step === 'start' && !recover">当前密码
          <input v-model="password" type="password" autocomplete="current-password" required :disabled="busy">
        </label>
        <label v-if="step !== 'start'">{{ step === 'old' ? '原邮箱验证码' : change ? '新邮箱验证码' : '邮箱验证码' }}
          <input v-model="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"
            placeholder="6 位数字" required :disabled="busy">
        </label>
        <label v-if="step === 'old' || (step === 'start' && !change)">{{ recover ? '已绑定邮箱' : change ? '新邮箱' : '邮箱地址' }}
          <input v-model.trim="email" type="email" autocomplete="email" required :disabled="busy">
        </label>
        <template v-if="step === 'verify' && recover">
          <label>新密码<input v-model="password" type="password" autocomplete="new-password" required
            placeholder="至少 12 个字符，不可复用原密码" :disabled="busy"></label>
          <label>确认新密码<input v-model="repeat" type="password" autocomplete="new-password" required :disabled="busy"></label>
        </template>
        <small v-if="step !== 'start'">验证码默认 5 分钟有效，输错 5 次后失效。{{ recover ? '复用原密码后需重新发码。' : '' }}</small>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <button class="button primary" :disabled="busy || (step === 'start' && (seconds > 0 || (recover && !school)))">
          {{ busy ? '处理中…' : step === 'verify' ? (recover ? '重置密码' : change ? '确认换绑' : '确认绑定')
            : step === 'old' ? '验证并发送至新邮箱' : seconds ? seconds + ' 秒后重新发送' : '发送验证码' }}
        </button>
        <div v-if="step !== 'start'" class="split">
          <button type="button" class="text-button" :disabled="busy" @click="move('start')">
            {{ change ? '重新验证原邮箱' : recover ? '修改账号信息' : '重新填写并发码' }}
          </button>
          <button v-if="recover" type="button" class="text-button" :disabled="busy || seconds > 0" @click="submit(true)">
            {{ seconds ? seconds + ' 秒后重新发送' : '重新发送' }}
          </button>
          <small v-else-if="seconds">{{ seconds }} 秒后可重新发码</small>
          <small v-else-if="change">重新发码需先验证原邮箱</small>
        </div>
      </form>
    </Modal>
  </Teleport>
</template>

<style scoped>
.verification { width:min(444px,calc(100vw - 80px)); overflow-wrap:anywhere; }
.hint { display:flex; gap:10px; background:#eef4ff; color:#304f83; padding:12px; border-radius:12px; }
.hint svg { flex:none; }
p, small { font-size:14px; line-height:1.6; }
small { color:var(--muted); font-size:13px; }
[role=status] { color:#286647; }
</style>
