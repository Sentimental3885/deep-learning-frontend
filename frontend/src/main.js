import { createApp, watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import LoadState from './LoadState.vue'
import Modal from './Modal.vue'
import Pager from './Pager.vue'
import { session } from './api'
import './styles.css'
import './theme.css'

const routes = [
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
  scrollBehavior: (to, from) => to.path === from.path ? undefined : { top: 0 },
})
function sessionRedirect(to) {
  const user = session.account?.user
  if (!user && to.path !== '/login') return { path: '/login', query: { next: to.fullPath } }
  if (user?.mustChangePassword && to.path !== '/password') {
    return { path: '/password', query: { next: to.path === '/login' ? to.query.next : to.fullPath } }
  }
  if (user && !user.mustChangePassword && ['/login', '/password'].includes(to.path)) return '/'
}
router.beforeEach(sessionRedirect)
watch(() => [session.account?.user?.userId, session.account?.user?.mustChangePassword], () => {
  const current = router.currentRoute.value
  const redirect = sessionRedirect(current)
  if (redirect && !current.meta.standalone) router.replace(redirect)
})
createApp(App).component('LoadState', LoadState).component('Modal', Modal).component('Pager', Pager).use(router).mount('#app')
