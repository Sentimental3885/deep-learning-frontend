<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, ArrowUpRight, Eye, EyeOff, RefreshCw } from 'lucide-vue-next'
import { workspaces } from '../roles'
import AzhuMascot from '../AzhuMascot.vue'
import { api, demoEnabled, post, session, setAccount } from '../api'
import { rows, useAction, useLoad } from '../shared'
import { dismissDialog } from '../motion'
const router = useRouter()
const route = useRoute()
const schoolId = ref('')
const help = ref(null)
function closeHelp() {
  const dialog = help.value
  dismissDialog(dialog, () => dialog.close())
}
const studentKey = 'deep-learning-stid'
const stid = ref('')
try { stid.value = localStorage.getItem(studentKey) || '' } catch { /* Storage may be disabled. */ }
const remember = ref(Boolean(stid.value))
function rememberStudent(value) {
  try {
    if (value) localStorage.setItem(studentKey, value)
    else localStorage.removeItem(studentKey)
  } catch { remember.value = false }
}
const password = ref('')
const nextPassword = ref('')
const confirmation = ref('')
const showPassword = ref(false)
const changingPassword = computed(() => route.path === '/password')
const { data: schools, busy, error, load } = useLoad(() => route.path, async () => {
  if (changingPassword.value) return []
  const list = rows(await api('/auth/schools', { public: true, signal: AbortSignal.timeout(10_000) }))
  if (!list.some(school => school.id === schoolId.value)) schoolId.value = list[0]?.id ?? ''
  return list
}, [])
const { run, saving, actionError } = useAction()
const canSubmit = computed(() => changingPassword.value || (!busy.value && !error.value && !!schoolId.value))
watch(changingPassword, () => { showPassword.value = false })
function enter() {
  const next = route.query.next
  const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? router.resolve(next) : null
  return router.replace(target && !['/login', '/password'].includes(target.path) ? target.fullPath : '/')
}
async function submit() {
  if (!canSubmit.value) return
  await run(async () => {
    if (changingPassword.value) {
      if (nextPassword.value.length < 12 || new TextEncoder().encode(nextPassword.value).length > 72) throw new Error('新密码至少 12 个字符，UTF-8 编码不超过 72 字节。')
      if (nextPassword.value !== confirmation.value) throw new Error('两次输入的新密码不一致。')
      await post('/auth/change-password', { currentPassword: password.value, newPassword: nextPassword.value })
      setAccount(null)
      password.value = nextPassword.value = confirmation.value = ''
      return router.replace({ path: '/login', query: { changed: '1', next: route.query.next } })
    }
    const login = await api('/auth/login', { method: 'POST', public: true, body: { schoolId: Number(schoolId.value), stid: stid.value.trim(), password: password.value } })
    if (!workspaces[login.user?.role]) throw new Error('无法识别账号角色。')
    rememberStudent(remember.value ? stid.value : "")
    setAccount(login)
    password.value = ''
    if (login.user.mustChangePassword) return router.replace({ path: '/password', query: { next: route.query.next } })
    return enter()
  })
}
function demoLogin() {
  setAccount({ demo: true, user: { userId: 1, stid: '20260001', name: '张同学', role: 3 } })
  enter()
}
</script>
<template>
  <main class="login-page">
    <div class="shell">
      <div class="art" aria-hidden="true">
        <svg class="sky" viewBox="0 0 1440 260" preserveAspectRatio="none">
          <path id="campus-band" d="M-80 240 C320 -90 665 286 1100 56 S1480 -62 1580 -130"
            fill="none" stroke="#121214" stroke-width="64"/>
          <text dy="7"><textPath href="#campus-band" startOffset="14%">山东大学 / SDU</textPath></text>
          <text dy="7"><textPath href="#campus-band" startOffset="44%">Deep Learning ↗</textPath></text>
        </svg>
        <svg class="road" viewBox="0 0 760 520">
          <path id="study-band" d="M-65 96 C100 395 335 294 482 327 S657 425 705 600"
            fill="none" stroke="#3049fa" stroke-width="78"/>
          <text dy="8"><textPath href="#study-band" startOffset="25%">数据结构 / Web 技术</textPath></text>
          <text dy="8"><textPath href="#study-band" startOffset="59%">下一步 / NEXT STEP ↗</textPath></text>
          <AzhuMascot full x="151" y="37" width="340" height="256" />
        </svg>
      </div>
      <section aria-labelledby="login-title">
        <ArrowUpRight :size="20" aria-hidden="true"/>
        <h1 id="login-title">{{ changingPassword ? '修改密码' : '登录 Deep Learning' }}</h1>
        <p class="subtitle">{{ changingPassword ? '请设置新密码，完成后重新登录。' : '走过的每一步，都是进步。' }}</p>
        <p v-if="route.query.changed" class="good" role="status">密码已更新，请使用新密码登录。</p>
        <form @submit.prevent="submit">
          <template v-if="!changingPassword">
            <label class="sr-only" for="school">学校</label>
            <div v-if="error || (!busy && !schools.length)" class="status" role="status">
              <span>{{ error ? '暂时无法获取学校列表' : '暂无可登录的学校' }}</span>
              <button type="button" @click="load()"><RefreshCw :size="14"/> 重试</button>
            </div>
            <select v-else id="school" v-model="schoolId" required :disabled="busy || saving">
              <option value="" disabled>{{ busy ? '正在加载学校…' : error ? '暂时无法加载学校' : '请选择学校' }}</option>
              <option v-for="school in schools" :key="school.id" :value="school.id">{{ school.schoolName }}</option>
            </select>
            <label class="sr-only" for="stid">学工号</label>
            <input id="stid" v-model.trim="stid" placeholder="学工号" autocomplete="username" autocapitalize="off" spellcheck="false" :disabled="saving" required>
          </template>
          <label class="sr-only" for="password">{{ changingPassword ? '当前密码' : '密码' }}</label>
          <div class="password">
            <input id="password" v-model="password" :placeholder="changingPassword ? '当前密码' : '密码'" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" :disabled="saving" required>
            <button type="button" :aria-label="showPassword ? '隐藏密码' : '显示密码'" :aria-pressed="showPassword" @click="showPassword = !showPassword">
              <EyeOff v-if="showPassword" :size="18"/><Eye v-else :size="18"/>
            </button>
          </div>
          <template v-if="changingPassword">
            <label for="new-password">新密码</label>
            <input id="new-password" v-model="nextPassword" type="password" placeholder="新密码" autocomplete="new-password" minlength="12" aria-describedby="password-rule" :disabled="saving" required>
            <small id="password-rule">至少 12 个字符，最多 72 字节。</small>
            <label for="confirm-password">确认新密码</label>
            <input id="confirm-password" v-model="confirmation" type="password" placeholder="确认新密码" autocomplete="new-password" :disabled="saving" required>
          </template>
          <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
          <button class="submit" :disabled="saving || !canSubmit">
            {{ saving ? (changingPassword ? '正在保存…' : '正在登录…') : (changingPassword ? '保存并重新登录' : '登录') }}
            <ArrowRight :size="16"/>
          </button>
        </form>
        <template v-if="!changingPassword">
          <div class="options">
            <label><input v-model="remember" type="checkbox" :disabled="saving" @change="!remember && rememberStudent('')">记住学工号</label>
            <button @click="help.showModal()">忘记密码？</button>
          </div>
          <button v-if="demoEnabled" class="demo" :disabled="saving" @click="demoLogin">进入学生端演示 <ArrowUpRight :size="14"/></button>
        </template>
        <button v-else-if="route.query.edit === '1' && !session.account?.user?.mustChangePassword" class="demo" :disabled="saving" @click="router.replace('/')">取消</button>
        <button v-else class="demo" :disabled="saving" @click="setAccount(null); router.replace({ path: '/login', query: { next: route.query.next } })">返回登录</button>
      </section>
    </div>
    <dialog ref="help" class="login-help" aria-labelledby="help-title" @cancel.prevent="closeHelp">
      <h2 id="help-title">忘记密码？</h2>
      <p>请联系学校管理员重置密码。</p>
      <button class="submit" @click="closeHelp">关闭</button>
    </dialog>
  </main>
</template>

<style scoped>
.login-page {
  --ink: #101010;
  --blue: #3049fa;

  background: white;
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
}
.shell {
  position: relative;
  min-height: 100svh;
  overflow: hidden;
  display: grid;
  grid-template-columns: 54% 46%;
  align-items: center;
  padding-block: clamp(134px, 21svh, 260px) clamp(40px, 8svh, 110px);
}
.art { position: absolute; inset: 0; pointer-events: none; }
.art text { font: 650 21px Arial, "Microsoft YaHei", sans-serif; fill: white; letter-spacing: .6px; }
.sky { position: absolute; top: 0; left: 0; width: 100%; height: min(19vw, 29svh); }
.road { position: absolute; width: min(54vw, 100svh); bottom: 0; left: 0; overflow: visible; }
.road .azhu-character { width: 340px; height: 256px; }
@media (prefers-reduced-motion: no-preference) {
  #campus-band { animation: drift 11s ease-in-out infinite alternate; }
  #study-band { animation: flow 8s ease-in-out infinite alternate; }
}
@keyframes drift {
  to { d: path("M-80 240 C320 -33 665 228 1100 67 S1480 -62 1580 -130"); }
}
@keyframes flow {
  to { d: path("M-65 138 C100 369 335 301 482 327 S690 437 705 600"); }
}
section { position: relative; grid-column: 2; width: min(80%, clamp(360px, 25vw, 480px)); margin-left: 4%; }
h1 { font-size: clamp(23px, 2.35vw, 44px); font-weight: 850; letter-spacing: -.035em; margin-top: 11px; }
.subtitle { color: #737373; font-size: clamp(13px, .85vw, 16px); margin: 10px 0 26px; }
form { display: grid; gap: 12px; }
form > label:not(.sr-only) { font-size: 14px; font-weight: 650; }
#password-rule { margin: 0; }
input:not([type=checkbox]), select {
  width: 100%; height: 48px; border: 1px solid transparent;
  background: #f2f2f2; border-radius: 5px; padding: 0 15px;
  font-size: 14px; transition: background .2s, border-color .2s;
}
input:not([type=checkbox]):focus, select:focus { background: white; border-color: var(--blue); outline: none; }
.password { position: relative; }
.password input:not([type=checkbox]) { padding-right: 48px; }
.password button { position: absolute; top: 4px; right: 5px; width: 40px; height: 40px; }
button { background: transparent; padding: 0; border: none; cursor: pointer; font: inherit; color: #656565; }
button:hover { color: var(--blue); }
.submit {
  width: 100%; height: 49px; background: var(--ink); color: white;
  font-size: 14px; font-weight: 650; border-radius: 5px;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  transition: background .2s, transform .2s;
}
.submit:hover:enabled { background: var(--blue); color: white; }
.submit:active:enabled { transform: translateY(1px); }

button:disabled { cursor: not-allowed; opacity: .72; }
.options, .status { display: flex; justify-content: space-between; align-items: center; font-size: 13px; gap: 6px; }
.options { margin-top: 14px; color: #656565; }
label { display: flex; align-items: center; gap: 6px; cursor: pointer; }
input[type=checkbox] { accent-color: var(--ink); width: 14px; height: 14px; }
.status { height: 48px; padding: 0 15px; border-radius: 5px; background: #f6f6fa; color: #656575; }
.demo, .status button { color: var(--blue); font-size: 13px; }
.demo { display: block; margin-top: 16px; padding-block: 4px; }
.demo:hover, .status button:hover { text-decoration: underline; }
dialog { border: 1px solid #ddd; border-radius: 14px; padding: 24px; max-width: min(380px,90vw); }
dialog::backdrop { background: #0005; }
dialog p { margin: 12px 0 20px; font-size: 14px; color: #666; }
@media (min-width: 1500px) {
  form { gap: 16px; }
  input:not([type=checkbox]), select, .status, .submit { height: 56px; font-size: 16px; }
  .password button { top: 8px; }
  .options, .demo, .status button { font-size: 15px; }
}
@media (max-width: 820px) {
  .shell { display: block; padding: 0 0 32px; }
  .art { position: relative; height: clamp(234px, 61vw, 325px); overflow: hidden; }
  .sky { width: 155%; height: auto; top: -4vw; }
  .road { width: min(88vw, 440px); left: 50%; bottom: max(-9vw, -45px); transform: translateX(-50%); }
  section { width: min(85%,390px); margin: 16px auto 0; }
  h1 { font-size: clamp(23px, 6vw, 30px); }
  .subtitle { margin-bottom: 18px; }
  select, input:not([type=checkbox]) { font-size: 16px; }
}
</style>
