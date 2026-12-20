<script setup>
import SiteFooter from '../SiteFooter.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, Check, ChevronDown, Eye, EyeOff, GraduationCap, LoaderCircle,
  Presentation, RefreshCw, School, ShieldCheck } from 'lucide-vue-next'
import { workspaces } from '../roles'
import { demoAccounts, quickLoginEnabled } from '../demoAccounts'
import LoginPoster from './LoginPoster.vue'
import { SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent, SelectViewport,
  SelectItem, SelectItemText, SelectItemIndicator } from 'reka-ui'
import { api, demoEnabled, post, session, setAccount } from '../api'
import { rows, useAction, useLoad } from '../shared'
import EmailVerification from '../EmailVerification.vue'
const router = useRouter()
const route = useRoute()
const schoolId = ref('')
const recovering = ref(false)
function recovered(identity) {
  recovering.value = false
  schoolId.value = identity.schoolId
  stid.value = identity.stid
  password.value = actionError.value = ''
  showPassword.value = false
  setAccount(null)
  router.replace({ path:'/login', query:{ changed:'1', next:route.query.next } })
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
const focusedField = ref('')
const loginSucceeded = ref(false)
const mascotPose = computed(() => {
  if (loginSucceeded.value) return 'success'
  if (focusedField.value === 'stid') return 'look'
  if (focusedField.value.endsWith('password') || showPassword.value) return 'cover'
  return ''
})
const changingPassword = computed(() => route.path === '/password')
const { data: schools, busy, error, load } = useLoad(() => route.path, async () => {
  if (changingPassword.value) return []
  const list = rows(await api('/auth/schools', { public: true, signal: AbortSignal.timeout(10_000) }))
  if (!list.some(school => school.id === schoolId.value)) schoolId.value = list[0]?.id ?? ''
  return list
}, [])
const { run, saving, actionError } = useAction()
const quickRole = ref(null)
const roleIcons = [ShieldCheck, School, Presentation, GraduationCap]
const canSubmit = computed(() => changingPassword.value || (!busy.value && !error.value && !!schoolId.value))
watch(changingPassword, () => { showPassword.value = false })
function enter() {
  const next = route.query.next
  const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? router.resolve(next) : null
  return router.replace(target && !['/login', '/password'].includes(target.path) ? target.fullPath : '/')
}
function login(credentials, role = null) {
  return run(async () => {
    quickRole.value = role
    const account = await api('/auth/login', { method: 'POST', public: true, body: credentials })
    if (!workspaces[account?.user?.role]) throw new Error('无法识别账号角色。')
    if (typeof account.accessToken !== 'string' || !account.accessToken ||
        typeof account.refreshToken !== 'string' || !account.refreshToken) {
      throw new Error('登录响应缺少令牌，请重试。')
    }
    if (role === null) rememberStudent(remember.value ? credentials.stid : '')
    loginSucceeded.value = true
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await new Promise(resolve => window.setTimeout(resolve, 420))
    }
    loginSucceeded.value = false
    setAccount(account)
    password.value = ''
    if (account.user.mustChangePassword) return router.replace({ path: '/password', query: { next: route.query.next } })
    return enter()
  })
}
function submit() {
  if (!canSubmit.value) return
  if (!changingPassword.value) {
    return login({ schoolId: Number(schoolId.value), stid: stid.value.trim(), password: password.value })
  }
  return run(async () => {
    quickRole.value = null
    if (nextPassword.value.length < 12 || new TextEncoder().encode(nextPassword.value).length > 72) throw new Error('新密码至少 12 个字符，UTF-8 编码不超过 72 字节。')
    if (nextPassword.value !== confirmation.value) throw new Error('两次输入的新密码不一致。')
    await post('/auth/change-password', { currentPassword: password.value, newPassword: nextPassword.value })
    const next = route.query.next
    setAccount(null)
    password.value = nextPassword.value = confirmation.value = ''
    // Let the session watcher start its fallback navigation before replacing it.
    await nextTick()
    return router.replace({ path: '/login', query: { changed: '1', next } })
  })
}
function quickLogin({ schoolId, stid, password, role, configured }) {
  if (quickLoginEnabled && !changingPassword.value && configured) {
    return login({ schoolId, stid, password }, role)
  }
}
function demoLogin() {
  if (saving.value) return
  setAccount({ demo: true, user: { userId: 1, stid: '20260001', name: '张同学', role: 3 } })
  enter()
}
</script>
<template>
  <main class="login-page">
    <div class="shell">
      <LoginPoster :pose="mascotPose" :length="stid.length"/>
      <section aria-labelledby="login-title">
        <h1 id="login-title">{{ changingPassword ? '修改密码' : '欢迎回来' }}</h1>
        <p v-if="changingPassword" class="subtitle">请设置新密码，完成后重新登录。</p>
        <p v-if="route.query.emailChanged" class="good" role="status">邮箱已换绑，请在所有设备上重新登录。</p>
        <p v-else-if="route.query.changed" class="good" role="status">密码已更新，请使用新密码登录。</p>
        <form @submit.prevent="submit" @focusin="focusedField = $event.target.id" @focusout="focusedField = ''">
          <template v-if="!changingPassword">
            <label for="school">学校</label>
            <div v-if="error || (!busy && !schools.length)" class="status" role="status">
              <span>{{ error ? '暂时无法获取学校列表' : '暂无可登录的学校' }}</span>
              <button type="button" @click="load()"><RefreshCw :size="14"/> 重试</button>
            </div>
            <SelectRoot v-else v-model="schoolId" :disabled="busy || saving" required>
              <SelectTrigger id="school" class="school"><SelectValue :placeholder="busy ? '正在加载学校…' : '请选择学校'"/><ChevronDown :size="17"/></SelectTrigger>
              <SelectPortal>
                <SelectContent class="login-school-menu" position="popper" :side-offset="5" :collision-padding="12">
                  <SelectViewport>
                    <SelectItem v-for="school in schools" :key="school.id" :value="school.id" class="school-item">
                      <SelectItemText>{{ school.schoolName }}</SelectItemText>
                      <SelectItemIndicator><Check :size="16"/></SelectItemIndicator>
                    </SelectItem>
                  </SelectViewport>
                </SelectContent>
              </SelectPortal>
            </SelectRoot>
            <label for="stid">学工号</label>
            <input id="stid" v-model.trim="stid" placeholder="请输入学工号" autocomplete="username" autocapitalize="off" spellcheck="false" :disabled="saving" required>
          </template>
          <label for="password">{{ changingPassword ? '当前密码' : '密码' }}</label>
          <div class="password">
            <input id="password" v-model="password" :placeholder="changingPassword ? '当前密码' : '请输入密码'" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" :disabled="saving" required>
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
          <div v-if="!changingPassword" class="options">
            <label><input v-model="remember" type="checkbox" :disabled="saving" @change="!remember && rememberStudent('')">记住学工号</label>
            <button type="button" :disabled="saving || !canSubmit" @click="recovering = true">忘记密码？</button>
          </div>
          <p v-if="actionError && quickRole === null" class="error" role="alert">{{ actionError }}</p>
          <button class="submit" :disabled="saving || !canSubmit">
            {{ saving && quickRole === null ? (changingPassword ? '正在保存…' : '正在登录…') : (changingPassword ? '保存并重新登录' : '登录') }}
          </button>
        </form>
        <template v-if="!changingPassword">
          <div v-if="quickLoginEnabled" class="quick-login" role="region" aria-labelledby="quick-login-title">
            <h2 id="quick-login-title">演示账号快捷登录</h2>
            <div class="quick-grid">
              <button v-for="account in demoAccounts" :key="account.role" class="quick-account" type="button"
                :disabled="saving || !account.configured" :aria-busy="saving && quickRole === account.role"
                @click="quickLogin(account)">
                <LoaderCircle v-if="saving && quickRole === account.role" class="state-spinner" :size="18" aria-hidden="true"/>
                <component :is="roleIcons[account.role]" v-else :size="18" aria-hidden="true"/>
                <span>
                  <strong>{{ account.title }}</strong>
                  <small v-if="saving && quickRole === account.role" role="status">正在登录…</small>
                  <small v-else>{{ account.configured ? account.label : '待配置' }}</small>
                </span>
              </button>
            </div>
            <p v-if="actionError && quickRole !== null" class="error" role="alert">{{ actionError }}</p>
          </div>
          <button v-if="demoEnabled" class="demo" :disabled="saving" @click="demoLogin">进入学生端演示 <ArrowUpRight :size="14"/></button>
        </template>
        <button v-else-if="route.query.edit === '1' && !session.account?.user?.mustChangePassword" class="demo" :disabled="saving" @click="router.replace('/')">取消</button>
        <button v-else class="demo" :disabled="saving" @click="setAccount(null); router.replace({ path: '/login', query: { next: route.query.next } })">返回登录</button>
        <SiteFooter v-if="!changingPassword"/>
      </section>
    </div>
    <EmailVerification v-if="recovering" mode="recover" :schools="schools" :school-id="schoolId" :stid="stid"
      @close="recovering = false" @done="recovered"/>
  </main>
</template>

<style scoped>
.login-page {background:#fffefd;color:#222;color-scheme:light;font-family:Arial,"PingFang SC","Microsoft YaHei",sans-serif}
.shell {min-height:100svh;display:grid;grid-template-columns:53.5% 1fr;padding:clamp(14px,1.5vw,32px)}
section {width:min(70%,440px);align-self:center;justify-self:center;padding:64px 0}
h1 {margin:0 0 30px;font-size:clamp(28px,2.55vw,42px);font-weight:750;line-height:1.25;letter-spacing:-.035em}
.subtitle,.good {margin:0 0 16px;font-size:14px}
form {display:grid;gap:10px}
label {display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;cursor:pointer}
form > label:not(:first-child) {margin-top:12px}
button {border:0;padding:0;background:none;cursor:pointer;color:inherit;font:inherit}
button:disabled {opacity:.6;cursor:not-allowed}
input:not([type=checkbox]),.school,.status {
  width:100%;height:clamp(44px,3.6vw,54px);padding:0 14px;border:1px solid #d3d3d5;
  color:#202023;background:#fff;border-radius:7px;font-size:15px;box-shadow:0 1px 2px #00000006;
}
.school,.options,.status {display:flex;align-items:center;justify-content:space-between;gap:8px}
input:not([type=checkbox]):focus,.school:focus-visible,.school[data-state=open] {outline:none;border-color:#888;box-shadow:0 0 0 3px #0001}
.password {position:relative}
.password input:not([type=checkbox]) {padding-right:48px}
.password button {position:absolute;right:3px;top:50%;transform:translateY(-50%);width:40px;height:40px;display:grid;place-items:center}
.options {margin:14px 0}
.options,.options label,.demo,.status {font-size:14px;font-weight:400}
input[type=checkbox] {margin:0;accent-color:#222;width:16px;height:16px}
.demo,.status button {display:flex;align-items:center;gap:5px}
.demo {margin-top:18px}
.options button:hover,.demo:hover,.status button:hover {text-decoration:underline}
.submit {width:100%;background:#232323;color:white;height:clamp(46px,4vw,56px);font-size:16px;font-weight:600;border-radius:7px;transition:background .2s}
.submit:hover:enabled {background:#080808}
.quick-login {margin-top:22px;padding-top:16px;border-top:1px solid #e5e4e1}
.quick-login h2 {margin:0 0 10px;font-size:14px;font-weight:600}
.quick-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.quick-account {
  display:flex;align-items:center;gap:9px;min-width:0;min-height:52px;padding:7px 10px;
  border:1px solid #d3d3d5;border-radius:7px;background:#fff;text-align:left;
}
.quick-account:enabled:hover,.quick-account[aria-busy=true] {border-color:#a89a76;background:#fff8e6}
.quick-account:focus-visible {outline:2px solid #888;outline-offset:2px}
.quick-account[aria-busy=true] {opacity:1;cursor:wait}
.quick-account svg {flex:none}
.quick-account strong,.quick-account small {display:block;line-height:1.4}
.quick-account strong {font-size:14px;overflow-wrap:anywhere}
.quick-account small {font-size:12px;color:#666}
.quick-login .error {margin:10px 0 0}
@media(prefers-reduced-motion:no-preference) {
 .quick-account {transition:background var(--motion-fast),border-color var(--motion-fast)}
}
@media(max-width:760px){
 .shell {grid-template-columns:1fr;grid-template-rows:clamp(116px,24svh,206px) auto;padding:64px 16px 20px}
 section {width:min(94%,420px);padding:26px 0;align-self:start}
 h1 {font-size:26px;margin-bottom:20px}
 input:not([type=checkbox]),.school {font-size:16px}
 form > label:not(:first-child) {margin-top:6px}
}
</style>

<style>
/* SelectPortal renders outside the scoped login form. */
.login-school-menu {
  box-sizing: border-box;
  width: var(--reka-select-trigger-width);
  max-height: min(300px, var(--reka-select-content-available-height, 300px));
  overflow: hidden;
  z-index: 110;
  padding: 5px;
  background: #fff;
  color: #222;
  border: 1px solid #dedede;
  border-radius: 10px;
  box-shadow: 0 8px 24px #22190016, 0 2px 5px #00000008;
}
.login-school-menu .school-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  border-radius: 6px;
  font: 14px/1.45 Arial, "PingFang SC", "Microsoft YaHei", sans-serif;
  cursor: pointer;
  outline: none;
}
.login-school-menu .school-item[data-highlighted] { background: #f3f3f4; }
.login-school-menu .school-item[data-state=checked] { background: #fff3bf; font-weight: 600; }
.login-school-menu .school-item svg { display: block; }
</style>
