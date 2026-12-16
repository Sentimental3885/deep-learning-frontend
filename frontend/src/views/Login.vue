<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Eye, EyeOff, GraduationCap } from 'lucide-vue-next'
import { workspaces } from '../roles'
import AzhuMascot from '../AzhuMascot.vue'
import { api, demoEnabled, post, session, setAccount } from '../api'
import { rows, useAction, useLoad } from '../shared'
const router = useRouter()
const route = useRoute()
const schoolId = ref('')
const stid = ref('')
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
    <div class="login-cover">
      <span class="login-mark"><GraduationCap :size="26" :stroke-width="1.6"/></span>
      <h1>Deep Sleep<br>Study</h1>
      <p>课程作业管理平台</p>
      <AzhuMascot class="login-mascot" full/>
    </div>
    <section class="login-form" aria-labelledby="login-title">
      <h2 id="login-title">{{ changingPassword ? '修改密码' : '账号登录' }}</h2>
      <p v-if="route.query.changed" class="good" role="status">密码已更新，请使用新密码登录。</p>
      <form class="form" @submit.prevent="submit">
        <template v-if="!changingPassword">
          <label>学校
            <select v-model="schoolId" required :disabled="busy || !!error || !schools.length || saving">
              <option value="" disabled>{{ busy ? '正在加载学校…' : error ? '暂时无法加载学校' : '请选择学校' }}</option>
              <option v-for="school in schools" :key="school.id" :value="school.id">{{ school.schoolName }}</option>
            </select>
          </label>
          <label>学工号<input v-model.trim="stid" autocomplete="username" autocapitalize="off" spellcheck="false" :disabled="saving" required></label>
        </template>
        <div class="password-field">
          <label for="student-password">{{ changingPassword ? '当前密码' : '密码' }}
            <input id="student-password" v-model="password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" :disabled="saving" required>
          </label>
          <button type="button" class="icon-button password-toggle" :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword">
            <EyeOff v-if="showPassword" :size="18" /><Eye v-else :size="18" />
          </button>
        </div>
        <template v-if="changingPassword">
          <label>新密码<input v-model="nextPassword" type="password" autocomplete="new-password" minlength="12" aria-describedby="password-rule" :disabled="saving" required></label>
          <small id="password-rule" class="muted">至少 12 个字符，最多 72 字节。</small>
          <label>确认新密码<input v-model="confirmation" type="password" autocomplete="new-password" :disabled="saving" required></label>
        </template>
        <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
        <div v-if="error || (!changingPassword && !busy && !schools.length)" class="error login-status" role="status">
          <span>{{ error ? '暂时无法获取学校列表。' : '当前没有可登录的学校。' }}</span>
          <button type="button" class="text-button" @click="load">重新加载</button>
        </div>
        <button class="button primary login-submit" :disabled="saving || !canSubmit">
          {{ saving ? (changingPassword ? '正在保存…' : '正在登录…') : (changingPassword ? '保存并重新登录' : '登录') }}<ArrowRight :size="17"/>
        </button>
      </form>
      <div v-if="!changingPassword" class="login-options">
        <p class="muted">忘记密码请联系学校管理员。</p>
        <button v-if="demoEnabled" class="button" :class="{ primary: !!error }" :disabled="saving" @click="demoLogin">进入学生端演示</button>
      </div>
      <button v-else-if="route.query.edit === '1' && !session.account?.user?.mustChangePassword" class="text-button" :disabled="saving" @click="router.replace('/')">取消</button>
      <button v-else class="text-button" :disabled="saving" @click="setAccount(null); router.replace({ path: '/login', query: { next: route.query.next } })">返回登录</button>
    </section>
  </main>
</template>
