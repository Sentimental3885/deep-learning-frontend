<script setup>
import { syncFrameMedia } from '../theme.js'
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post, logout, session } from '../api'

const frame = ref()
const router = useRouter()
const id = useRoute().query.post
const src = '/deepblog/index.html#/' + (/^\d+$/.test(id) ? 'post/' + id : '')
const { userId, name } = session.account.user
// Only expose forum operations. The student client owns login and token refresh.
window.deepSleepForum = {
  user: { id: userId, name: name || '同学' },
  categories: () => get('/forum/categories'),
  posts: (page, size, categoryId) => get('/forum/posts', { page, size, categoryId }),
  detail: id => get('/forum/posts/' + Number(id)),
  publish: ({ title, content, categoryId }) => post('/forum/posts', { title, content, categoryId }),
}
async function handleMessage(event) {
  if (event.origin !== location.origin || event.source !== frame.value?.contentWindow) return
  if (event.data === 'blog:logout') {
    try { await logout() } finally { router.replace('/login') }
  }
}
window.addEventListener('message', handleMessage)
onBeforeUnmount(() => {
  window.removeEventListener('message', handleMessage)
  delete window.deepSleepForum
})
</script>

<template>
  <iframe data-themed @load="syncFrameMedia($event.target)" ref="frame" title="学习论坛" :src="src" />
</template>

<style scoped>
iframe { display:block; width:100%; height:100%; border:0 }
</style>
