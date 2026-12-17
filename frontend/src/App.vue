<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookOpen, CalendarDays, House, MessageSquare, Newspaper, PanelLeft, Search } from 'lucide-vue-next'
import { workspaces } from './roles'
import AzhuMascot from './AzhuMascot.vue'
import StudentProfile from './StudentProfile.vue'
import ThemeSwitch from './ThemeSwitch.vue'
import AssistantLauncher from './AssistantLauncher.vue'
import { api, get, put, logout, readerEnabled, session, setAccount, updateAccount } from './api'
import { assignmentTarget, person, rows, timeLabel, useAction, useLoad } from './shared'
const route = useRoute()
const router = useRouter()
const query = ref('')
const unread = ref(0)
const unreadOnly = ref(false)
const page = ref(1)
const active = ref('')
const navigationOpen = ref(false)
const navigationToggle = ref()
const navigationPanel = ref()
let navigationPinned = false
let pointerInNavigation = false
let navigationTimer
const { saving, actionError, run } = useAction()
const account = computed(() => session.account)
const profileKey = computed(() => {
  const u = account.value?.user
  return 'dl-profile:' + JSON.stringify([!!account.value?.demo,u?.schoolId,u?.userId,u?.stid])
})
const profile = ref({})
watch(profileKey, key => {
  try { profile.value = JSON.parse(localStorage.getItem(key)) || {} }
  catch { profile.value = {} }
}, { immediate:true })
const displayName = computed(() => profile.value.nickname || person(account.value?.user))
let unreadVersion = 0
const { data: notices, busy: loadingNotices, error: noticeError, load: loadNotices } = useLoad(
  () => active.value === 'notices' && [unreadOnly.value, page.value],
  async () => {
    if (active.value !== 'notices') return null
    return get('/notifications', { unreadOnly: unreadOnly.value, page: page.value })
  },
)
const student = computed(() => account.value?.user?.role === 3)
const workspace = computed(() => workspaces[account.value?.user?.role] ?? workspaces[3])
const nav = [
  { to: '/', label: '学习乐园', icon: House },
  { to: '/courses', label: '我的课程', icon: BookOpen },
  { to: '/learning/calendar', label: '个人学习中心', icon: CalendarDays },
  ...(readerEnabled ? [{ to: '/reader', label: '外刊学习助手', icon: Newspaper }] : []),
  { to: '/forum', label: '学习论坛', icon: MessageSquare },
]
function current(to) {
  if (to === '/') return route.path === '/'
  if (to === '/courses') return route.path.startsWith('/courses') || route.path === '/timetable'
  return route.path.startsWith(to.split('/').slice(0, 2).join('/'))
}
function closeNavigation() {
  clearTimeout(navigationTimer)
  navigationPinned = false
  pointerInNavigation = false
  navigationOpen.value = false
}
async function toggleNavigation(event) {
  if (navigationOpen.value) {
    closeNavigation()
    return
  }
  clearTimeout(navigationTimer)
  navigationPinned = true
  navigationOpen.value = true
  if (event.detail === 0) {
    await nextTick()
    const panel = navigationPanel.value
    const link = panel?.querySelector('[aria-current="page"]') ?? panel?.querySelector('a')
    link?.focus({ preventScroll: true })
  }
}
function enterNavigation(event) {
  if (event.pointerType !== 'mouse') return
  pointerInNavigation = true
  clearTimeout(navigationTimer)
  navigationOpen.value = true
}
function leaveNavigation(event) {
  if (event.pointerType !== 'mouse') return
  pointerInNavigation = false
  if (navigationPinned) return
  navigationTimer = setTimeout(() => {
    if (!navigationPanel.value?.contains(document.activeElement)) closeNavigation()
  }, 160)
}
function leaveNavigationFocus(event) {
  if (!navigationPinned && !pointerInNavigation && !navigationPanel.value?.contains(event.relatedTarget)) closeNavigation()
}
function dismissNavigationOnOutsidePress(event) {
  if (!navigationOpen.value || navigationToggle.value?.contains(event.target) || navigationPanel.value?.contains(event.target)) return
  closeNavigation()
}
function dismissNavigationOnEscape(event) {
  if (event.key !== 'Escape' || !navigationOpen.value || active.value) return
  event.preventDefault()
  closeNavigation()
  navigationToggle.value?.focus({ preventScroll: true })
}
onMounted(() => {
  document.addEventListener('pointerdown', dismissNavigationOnOutsidePress)
  document.addEventListener('keydown', dismissNavigationOnEscape)
})
onUnmounted(() => {
  clearTimeout(navigationTimer)
  document.removeEventListener('pointerdown', dismissNavigationOnOutsidePress)
  document.removeEventListener('keydown', dismissNavigationOnEscape)
})
const term = ref('')
watch(() => account.value?.user?.userId, async id => {
  term.value = ''
  if (!id || account.value.user.mustChangePassword) return
  const current = account.value
  if (!current.demo) {
    try {
      const user = await api('/auth/me')
      if (session.account?.user?.userId !== id) return
      if (!workspaces[user.role]) return setAccount(null)
      updateAccount({ ...session.account, user })
      if (user.mustChangePassword) return
    } catch {
      if (!session.account || session.account.user.mustChangePassword) return
    }
  }
  if (!student.value) return
  const result = rows(await get('/academic/terms').catch(() => []))
  if (account.value?.user?.userId === id) term.value = (result.find(item => item.current) ?? result[0])?.name || ''
}, { immediate: true })
async function countUnread() {
  const version = ++unreadVersion
  const user = account.value?.user
  if (!user || !student.value || user.mustChangePassword) {
    unread.value = 0
    return
  }
  const result = await get('/notifications/unread-count').catch(() => null)
  if (result && version === unreadVersion) unread.value = result.unreadCount ?? 0
}
watch(() => [route.fullPath, account.value?.user?.userId], () => {
  closeNavigation()
  active.value = ''
  countUnread()
}, { immediate: true })
function openNotices() {
  page.value = 1
  actionError.value = ''
  active.value = 'notices'
}
watch(unreadOnly, () => { page.value = 1 }, { flush: 'sync' })
async function readNotice(notice) {
  await run(async () => {
    if (!notice.readAt) {
      const wasRead = await put('/notifications/' + notice.id + '/read')
      notice.readAt = wasRead?.readAt ?? new Date().toISOString()
      await countUnread()
    }
    if (notice.type === 'QUESTION_REPLIED' && notice.target?.questionId) {
      await router.push({ path: '/courses/' + notice.target.offeringId, query: { tab: 'qa', question: notice.target.questionId } })
    } else if (notice.type === 'GRADE_PUBLISHED' && notice.target?.assignmentId) {
      await router.push(assignmentTarget(notice.target, 'feedback'))
    } else {
      if (unreadOnly.value && rows(notices.value).length === 1 && page.value > 1) page.value--
      else await loadNotices()
    }
  })
}
async function markAll() {
  await run(async () => {
    const result = await put('/notifications/read-all')
    unreadVersion++
    unread.value = result?.unreadCount ?? 0
    if (page.value !== 1) page.value = 1
    else await loadNotices()
  })
}
function search() {
  if (query.value.trim()) router.push({ path: '/search', query: { q: query.value.trim() } })
}
async function leave() {
  active.value = ''
  await logout().catch(() => {})
}
</script>
<template>
  <template v-if="route.meta.standalone">
    <ThemeSwitch v-if="!route.path.startsWith('/notebooks/')" class="standalone-theme"/>
    <RouterView/>
  </template>
  <div v-else class="app-shell" :class="{ 'staff-shell': !student }">
    <header class="topbar">
      <div class="brand-group">
        <button v-if="student" ref="navigationToggle" class="icon-button nav-toggle" type="button" aria-label="导航菜单" aria-controls="app-navigation" :aria-expanded="navigationOpen" @click="toggleNavigation">
          <PanelLeft :size="19" aria-hidden="true"/>
        </button>
        <RouterLink :to="workspace.path" class="brand">
          <img src="/deep-learning-azhu.png" alt="Deep Learning 首页">
        </RouterLink>
      </div>
      <div class="top-actions">
        <span v-if="account?.demo" class="demo-label">演示模式</span>
        <span v-if="!student" class="staff-identity">{{ workspace.title }} · {{ person(account?.user) }}</span>
        <form v-if="student" class="searchbox" role="search" @submit.prevent="search">
          <button type="submit" aria-label="搜索"><Search :size="18"/></button>
          <input v-model="query" aria-label="搜索课程或作业" placeholder="搜索课程或作业">
        </form>
        <ThemeSwitch/>
        <button v-if="student" class="button notification" aria-label="通知" :aria-description="unread ? unread + ' 条未读' : undefined" @click="openNotices">
          <AzhuMascot mail class="notification-mascot"/>通知
          <span v-if="unread" class="unread-dot" aria-hidden="true">{{ unread > 99 ? '99+' : unread }}</span>
        </button>
        <button class="avatar" :style="{ backgroundColor: profile.color }" :aria-label="displayName + '的账号菜单'" @click="active = 'account'">
          <img v-if="profile.avatar" class="profile-avatar-image" :src="profile.avatar" alt="">
          <span v-else>{{ /^\d+$/.test(displayName) ? '学' : Array.from(displayName)[0] }}</span>
        </button>
      </div>
    </header>
    <div v-if="student" class="edge-navigation" @pointerenter="enterNavigation" @pointerleave="leaveNavigation">
      <div class="nav-edge" aria-hidden="true"></div>
      <aside id="app-navigation" ref="navigationPanel" class="sidebar" :class="{ 'is-open': navigationOpen }" :inert="!navigationOpen" @focusout="leaveNavigationFocus">
        <p class="term">{{ term || '学生空间' }}</p>
        <nav aria-label="主导航">
          <RouterLink v-for="item in nav" :key="item.to" :to="item.to" :class="{ selected: current(item.to) }" :aria-current="current(item.to) ? 'page' : undefined" @click="closeNavigation">
            <component :is="item.icon" :size="19" aria-hidden="true"/> {{ item.label }}
          </RouterLink>
        </nav>
      </aside>
    </div>
    <main :class="route.path === '/reader' ? 'reading-space' : route.path === '/forum' ? 'forum-space' : 'main'"><RouterView :key="route.path === '/forum' ? profileKey + route.fullPath : (route.name ?? route.matched[0]?.path)"/></main>
    <AssistantLauncher v-if="student && route.path !== '/ai'" :quiet="Boolean(active) || navigationOpen"/>
    <Modal v-if="active === 'notices'" class="notice-mailbox" title="课间信箱" :locked="saving" @close="active = ''">
      <div class="split mailbox-tools"><label class="check"><input v-model="unreadOnly" type="checkbox" :disabled="saving">仅看未读</label><button class="text-button" :disabled="!unread || saving" @click="markAll">全部标为已读</button></div>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <LoadState :busy="loadingNotices" :error="noticeError" :empty="!rows(notices).length" :message="unreadOnly ? '没有未读通知' : '暂无通知'" @retry="loadNotices">
        <button v-for="(notice, index) in rows(notices)" :key="notice.id" class="notice-row" :class="{ 'mailbox-note': !notice.readAt && index === rows(notices).findIndex(item => !item.readAt) }" :disabled="saving" @click="readNotice(notice)">
          <span class="mailbox-dot" :class="{ 'is-unread': !notice.readAt }" aria-hidden="true"></span>
          <span class="mailbox-message">
            <strong>{{ notice.title }}</strong>
            <small>{{ timeLabel(notice.createdAt) }}<span v-if="!notice.readAt" class="sr-only"> · 未读</span></small>
          </span>
        </button>
      </LoadState>
      <Pager v-if="!loadingNotices && !saving" v-model:page="page" :result="notices"/>
    </Modal>
    <StudentProfile v-if="student && active === 'account'" :key="profileKey" :storage-key="profileKey" :profile="profile" :account="account" :term="term"
      @saved="profile = $event" @close="active = ''" @logout="active = ''; leave()"/>
    <Modal v-if="!student && active === 'account'" :title="workspace.title + '账号'" @close="active = ''">
      <p>{{ person(account?.user) }} · {{ workspace.title }}</p>
      <RouterLink class="button" to="/password?edit=1">修改密码</RouterLink>
      <button class="button" @click="leave">退出登录</button>
    </Modal>
  </div>
</template>
