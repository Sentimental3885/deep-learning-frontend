<script setup>
import SiteFooter from './SiteFooter.vue'
import FeedbackList from './FeedbackList.vue'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PanelLeft, Search } from 'lucide-vue-next'
import { workspaces } from './roles'
import AzhuMascot from './AzhuMascot.vue'
import StudentNavigation from './StudentNavigation.vue'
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
const demoProfile = ref({})
const failedAvatar = ref('')
const profile = computed(() => {
  if (account.value?.demo) return demoProfile.value
  const url = account.value?.user?.avatarUrl
  return { avatar: url && url !== failedAvatar.value ? url : '' }
})
watch(profileKey, key => {
  failedAvatar.value = ''
  if (!account.value?.demo) return
  try { demoProfile.value = JSON.parse(localStorage.getItem(key)) || {} }
  catch { demoProfile.value = {} }
}, { immediate:true })
const displayName = computed(() => person(account.value?.user))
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
const desktopQuery = window.matchMedia(readerEnabled ? '(min-width: 90em)' : '(min-width: 80em)')
const desktopNav = ref(desktopQuery.matches)
function syncNavigationLayout() {
  desktopNav.value = desktopQuery.matches
  closeNavigation()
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
  desktopQuery.addEventListener('change', syncNavigationLayout)
  document.addEventListener('pointerdown', dismissNavigationOnOutsidePress)
  document.addEventListener('keydown', dismissNavigationOnEscape)
})
onUnmounted(() => {
  desktopQuery.removeEventListener('change', syncNavigationLayout)
  clearTimeout(navigationTimer)
  document.removeEventListener('pointerdown', dismissNavigationOnOutsidePress)
  document.removeEventListener('keydown', dismissNavigationOnEscape)
})
const term = ref('')
const profileError = ref(false)
let profileRequest
async function refreshUser() {
  const current = account.value
  if (!current || current.demo || current.user.mustChangePassword) return
  if (profileRequest?.user === current.user) return profileRequest.promise
  profileError.value = false
  const request = { user: current.user }
  profileRequest = request
  request.promise = api('/auth/me').then(user => {
    if (account.value?.user !== request.user) return
    if (!workspaces[user.role]) return setAccount(null)
    updateAccount({ ...account.value, user })
  }).catch(() => {
    if (account.value?.user === request.user) profileError.value = true
  }).finally(() => {
    if (profileRequest === request) profileRequest = null
  })
  return request.promise
}
// A failed replacement URL must not trigger another refresh loop.
let retryAvatar = true
function avatarError(url) {
  if (account.value?.demo || !url || url !== account.value?.user?.avatarUrl) return
  failedAvatar.value = url
  if (!retryAvatar) return
  retryAvatar = false
  refreshUser()
}
watch([profileKey, () => account.value?.user?.avatarUploadId], () => {
  retryAvatar = true
  failedAvatar.value = ''
})
function saveAvatar(value) {
  if (account.value.demo) {
    demoProfile.value = value
    return
  }
  const { avatarUrl, avatarUploadId } = value
  const user = { ...account.value.user, avatarUrl, avatarUploadId }
  updateAccount({ ...account.value, user })
}
watch(active, value => {
  if (value === 'account') refreshUser()
})
watch(profileKey, async key => {
  term.value = ''
  profileError.value = false
  await refreshUser()
  if (key !== profileKey.value || !student.value || account.value.user.mustChangePassword) return
  const result = rows(await get('/academic/terms').catch(() => []))
  if (key === profileKey.value) term.value = (result.find(item => item.current) ?? result[0])?.name || ''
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
watch([() => route.fullPath, () => account.value?.user?.userId], () => {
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
    for (const notice of rows(notices.value)) notice.readAt ||= new Date().toISOString()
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
    <ThemeSwitch v-if="!route.meta.public && !route.path.startsWith('/notebooks/')" class="standalone-theme"/>
    <RouterView/>
  </template>
  <div v-else class="app-shell" :class="{ 'staff-shell': !student }">
    <header class="topbar" :class="{ 'with-navigation': student && desktopNav }">
      <div class="brand-group">
        <button v-if="student && !desktopNav" ref="navigationToggle" class="icon-button nav-toggle" type="button" aria-label="导航菜单" aria-controls="app-navigation" :aria-expanded="navigationOpen" @click="toggleNavigation">
          <PanelLeft :size="19" aria-hidden="true"/>
        </button>
        <RouterLink :to="workspace.path" class="brand">
          <img src="/deep-learning-azhu.png" alt="Deep Learning 首页">
        </RouterLink>
        <span v-if="student && desktopNav" class="header-term" :title="term">{{ term || '学生空间' }}</span>
      </div>
      <StudentNavigation v-if="student && desktopNav"/>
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
          <Transition name="badge">
            <span v-if="unread" :key="unread" class="unread-dot" aria-hidden="true">{{ unread > 99 ? '99+' : unread }}</span>
          </Transition>
        </button>
        <button class="avatar" :style="{ backgroundColor: profile.color }" :aria-label="displayName + '的账号菜单'" @click="active = 'account'">
          <img v-if="profile.avatar" class="profile-avatar-image" :src="profile.avatar" alt="" @error="avatarError($event.target.getAttribute('src'))" @load="retryAvatar = true">
          <span v-else>{{ /^\d+$/.test(displayName) ? '学' : Array.from(displayName)[0] }}</span>
        </button>
      </div>
    </header>
    <div v-if="student && !desktopNav" class="edge-navigation" @pointerenter="enterNavigation" @pointerleave="leaveNavigation">
      <div class="nav-edge" aria-hidden="true"></div>
      <aside id="app-navigation" ref="navigationPanel" class="sidebar" :class="{ 'is-open': navigationOpen }" :inert="!navigationOpen" @focusout="leaveNavigationFocus">
        <p class="term">{{ term || '学生空间' }}</p>
        <StudentNavigation :visible="navigationOpen" @navigate="closeNavigation"/>
      </aside>
    </div>
    <main :class="route.path === '/reader' ? 'reading-space' : route.path === '/forum' ? 'forum-space' : 'main'"><RouterView :key="route.path === '/forum' ? profileKey + route.fullPath : (route.name ?? route.matched[0]?.path)"/></main>
    <SiteFooter v-if="!['/reader', '/forum', '/ai'].includes(route.path)"/>
    <AssistantLauncher v-if="student && route.path !== '/ai'" :quiet="Boolean(active) || navigationOpen"/>
    <Modal v-if="active === 'notices'" class="notice-mailbox" title="课间信箱" :locked="saving" @close="active = ''">
      <div class="split mailbox-tools"><label class="check"><input v-model="unreadOnly" type="checkbox" :disabled="saving">仅看未读</label><button class="text-button" :disabled="!unread || saving || loadingNotices" @click="markAll">全部标为已读</button></div>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
      <LoadState :busy="loadingNotices && !rows(notices).length" :error="noticeError" @retry="loadNotices">
        <FeedbackList class="mailbox-list" :aria-busy="loadingNotices">
          <button v-for="(notice, index) in rows(notices)" :key="notice.id" class="notice-row" :class="{ 'mailbox-note': !notice.readAt && index === rows(notices).findIndex(item => !item.readAt) }" :disabled="saving || loadingNotices" @click="readNotice(notice)">
            <span class="mailbox-dot" :class="{ 'is-unread': !notice.readAt }" aria-hidden="true"></span>
            <span class="mailbox-message">
              <strong>{{ notice.title }}</strong>
              <small>{{ timeLabel(notice.createdAt) }}<span v-if="!notice.readAt" class="sr-only"> · 未读</span></small>
            </span>
          </button>
        </FeedbackList>
        <LoadState v-if="!rows(notices).length" empty :message="unreadOnly ? '没有未读通知' : '暂无通知'"/>
      </LoadState>
      <Pager v-if="!loadingNotices && !saving" v-model:page="page" :result="notices"/>
    </Modal>
    <StudentProfile v-if="account && active === 'account'" :key="profileKey" :storage-key="profileKey" :profile="profile" :account="account" :term="term"
      :refresh-error="profileError" @retry="refreshUser"
      :role-title="workspace.title" @avatar-error="avatarError" @saved="saveAvatar" @close="active = ''" @logout="active = ''; leave()"/>
  </div>
</template>
