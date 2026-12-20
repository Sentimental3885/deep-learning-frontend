<script setup>
import { onMounted, ref } from 'vue'
import { Mail } from 'lucide-vue-next'
import { get, session, updateAccount } from './api'
import EmailVerification from './EmailVerification.vue'

const security = ref(null)
const failed = ref(false)
const open = ref(false)
const bound = ref(false)

async function refresh() {
  failed.value = false
  security.value = null
  try {
    const data = await get('/system/me/security')
    if (typeof data?.emailBound !== 'boolean') throw new Error()
    security.value = data
    const account = session.account
    if (account && account.user.emailBound !== data.emailBound) {
      updateAccount({ ...account, user:{ ...account.user, emailBound:data.emailBound } })
    }
  } catch {
    failed.value = true
  }
}
onMounted(refresh)
function completed() {
  open.value = false
  bound.value = true
  refresh()
}
</script>

<template>
  <div class="security">
    <Mail :size="19" aria-hidden="true"/>
    <div>
      <strong>安全邮箱</strong>
      <p v-if="security">{{ security.emailBound ? security.maskedEmail : '绑定后可通过邮箱找回密码' }}</p>
      <p v-else>{{ failed ? '安全信息加载失败' : '正在查询…' }}</p>
      <p v-if="bound" class="good" role="status">邮箱绑定成功</p>
    </div>
    <button v-if="failed" class="text-button" @click="refresh">重试</button>
    <button v-else-if="security" class="button" @click="open = true">
      {{ security.emailBound ? '换绑邮箱' : '绑定邮箱' }}
    </button>
    <EmailVerification v-if="open" :mode="security.emailBound ? 'change' : 'bind'" :masked="security.maskedEmail"
      @close="open = false" @done="completed"/>
  </div>
</template>

<style scoped>
.security { display:flex; align-items:center; gap:12px; padding:14px; background:#f2f6fc; border-radius:12px; font-size:14px; }
.security svg { color:var(--blue); flex:none; }
.security p { margin-top:4px; overflow-wrap:anywhere; color:var(--muted); }
.security button { flex:none; margin-left:auto; }
@media(max-width:420px) { .security svg { display:none; } }
</style>
