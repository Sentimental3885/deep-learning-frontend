import { createApp, watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import LoadState from './LoadState.vue'
import Modal from './Modal.vue'
import Pager from './Pager.vue'
import { readerEnabled, session } from './api'
import './styles.css'
import './theme.css'
import './staff.css'
import './motion.css'
import { installPageMotion } from './motion'
import { rememberCoursePosition, restorePosition } from './scroll'
import { redirectFor } from './roles'

const routes = [
  ...['/about', '/team'].map(path => ({
    path, meta: { standalone: true, public: true }, component: () => import('./views/Showcase.vue'),
  })),
  {
    path: '/super-admin', meta: { role: 0 }, component: () => import('./views/SuperAdmin.vue'),
    children: [
      { path: '', meta: { section: 'overview' }, component: () => import('./views/SystemOverview.vue') },
      { path: 'schools', meta: { section: 'schools' }, component: () => import('./views/Schools.vue') },
      { path: 'runtime', meta: { section: 'runtime' }, component: () => import('./views/RuntimeMonitor.vue') },
    ],
  },
  { path: '/admin/:section?', meta: { role: 1 }, component: () => import('./views/Admin.vue') },
  { path: '/teacher/:offeringId?', meta: { role: 2 }, component: () => import('./views/Workspace.vue') },
  { path: '/login', component: () => import('./views/Login.vue'), meta: { standalone: true } },
  { path: '/password', component: () => import('./views/Login.vue'), meta: { standalone: true } },
  { path: '/', component: () => import('./views/Home.vue') },
  { path: '/courses', component: () => import('./views/Courses.vue') },
  { path: '/timetable', component: () => import('./views/Courses.vue') },
  { path: '/courses/:offeringId', component: () => import('./views/Course.vue') },
  { path: '/courses/:offeringId/assignments/:assignmentId/:panel?', component: () => import('./views/Assignment.vue') },
  { path: '/learning', redirect: '/learning/calendar' },
  { path: '/learning/forum', redirect: '/forum' },
  { path: '/forum', component: () => import('./views/Forum.vue') },
  { path: '/learning/:tab', component: () => import('./views/Learning.vue') },
  { path: '/notebooks/:notebookId/:noteId?', component: () => import('./views/Notebook.vue'), meta: { standalone: true } },
  { path: '/library', redirect: '/reader' },
  { path: '/reader', component: () => import('./views/Reader.vue') },
  { path: '/search', component: () => import('./views/Library.vue') },
  { path: '/ai', component: () => import('./views/Assistant.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: restorePosition,
})
function sessionRedirect(to) {
  if (to.path === '/reader' && !readerEnabled) return '/'
  return redirectFor(to, session.account?.user)
}
router.beforeEach(sessionRedirect)
router.afterEach(rememberCoursePosition)
installPageMotion(router)
watch(() => [session.account?.user?.userId, session.account?.user?.role, session.account?.user?.mustChangePassword], () => {
  const current = router.currentRoute.value
  const redirect = sessionRedirect(current)
  if (redirect && current.path !== '/login' && (current.path !== '/password' || !session.account)) router.replace(redirect)
})
createApp(App).component('LoadState', LoadState).component('Modal', Modal).component('Pager', Pager).use(router).mount('#app')
