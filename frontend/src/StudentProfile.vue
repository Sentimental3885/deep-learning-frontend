<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Check, KeyRound, LogOut, PencilLine } from 'lucide-vue-next'
import { api, post, setAccount } from './api'
import { rows, useAction, useLoad } from './shared'

const props = defineProps({ account:Object, profile:Object, storageKey:String, term:String })
const emit = defineEmits(['saved','close','logout'])
const router = useRouter()
const user = computed(() => props.account.user)
const colors = { 雾蓝:'#e2ebff', 杏橙:'#ffe4ce', 青竹:'#d9f1df', 丁香:'#eee5fc', 樱粉:'#fce1e8' }
const draft = reactive({ nickname:'', major:'', group:'', color:colors.雾蓝, avatar:'', ...props.profile })
const choosingAvatar = ref(false)
const mode = ref('view')
const notice = ref('')
const editing = computed(() => mode.value === 'edit')
const nickname = computed(() => (editing.value ? draft : props.profile).nickname || user.value.name || '同学')
const school = useLoad(() => user.value.schoolId, async () => {
  if (props.account.demo || !user.value.schoolId) return ''
  const list = rows(await api('/auth/schools', { public:true, signal:AbortSignal.timeout(10000) }))
  return list.find(s => String(s.id) === String(user.value.schoolId))?.schoolName
})
const { saving, actionError, run } = useAction()
const password = reactive({ current:'', next:'', repeat:'' })
function switchMode(next) {
  notice.value = ''
  actionError.value = ''
  Object.assign(password, { current:'', next:'', repeat:'' })
  if (next === 'edit') Object.assign(draft, { nickname:'', major:'', group:'', color:colors.雾蓝, avatar:'' }, props.profile)
  mode.value = next
}
async function chooseAvatar(event) {
  const input = event.currentTarget
  const file = input.files[0]
  input.value = ''
  if (!file) return
  actionError.value = ''
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    actionError.value = '请选择 10 MB 以内的 JPG、PNG 或 WebP 图片。'
    return
  }
  choosingAvatar.value = true
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const size = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    canvas.getContext('2d').drawImage(image, (image.naturalWidth-size)/2, (image.naturalHeight-size)/2, size, size, 0, 0, 192, 192)
    if (input.isConnected) draft.avatar = canvas.toDataURL('image/webp', .86)
  } catch {
    if (input.isConnected) actionError.value = '无法读取这张图片，请换一张试试。'
  } finally {
    URL.revokeObjectURL(url)
    choosingAvatar.value = false
  }
}
function save() {
  if (choosingAvatar.value) return
  const value = { ...draft }
  try { localStorage.setItem(props.storageKey, JSON.stringify(value)) }
  catch { actionError.value = '保存失败，请检查浏览器的本地存储权限。'; return }
  emit('saved',value)
  switchMode('view')
  notice.value = '个人资料已保存到此浏览器'
}
function changePassword() {
  run(async () => {
    if (props.account.demo) return
    if (password.next.length < 12 || new TextEncoder().encode(password.next).length > 72) throw new Error('新密码至少 12 个字符，UTF-8 编码不超过 72 字节。')
    if (password.next !== password.repeat) throw new Error('两次输入的新密码不一致。')
    await post('/auth/change-password', { currentPassword:password.current, newPassword:password.next })
    emit('close')
    setAccount(null)
    // Let the session watcher schedule its redirect before adding the success notice.
    await nextTick()
    await router.replace({ path:'/login', query:{changed:'1'} })
  })
}
</script>

<template>
  <Modal :title="editing ? '编辑个人资料' : mode==='password' ? '修改密码' : '个人信息'" :locked="saving" @close="emit('close')">
    <div class="profile">
      <header>
        <b :style="{backgroundColor:editing ? draft.color : profile.color || colors.雾蓝}">
          <img v-if="editing ? draft.avatar : profile.avatar" class="profile-avatar-image" :src="editing ? draft.avatar : profile.avatar" alt="">
          <span v-else>{{ Array.from(nickname)[0] }}</span>
        </b>
        <div><h3>{{ nickname }}</h3><small>学生 · {{ user.stid }}</small></div>
        <button v-if="mode==='view'" class="text-button" @click="switchMode('edit')"><PencilLine :size="15"/> 编辑资料</button>
      </header>
      <template v-if="mode==='view'">
        <dl>
          <dt>学校</dt><dd>{{ school.busy.value ? '加载中…' : school.data.value || (user.schoolId ? '学校编号 ' + user.schoolId : '未提供') }}
            <button v-if="school.error.value" class="text-button" @click="school.load">重新获取校名</button>
          </dd>
          <dt>当前学期</dt><dd>{{ term || '未提供' }}</dd>
          <dt>专业</dt><dd>{{ profile.major || '未填写' }}</dd>
          <dt>班级</dt><dd>{{ profile.group || '未填写' }}</dd>
        </dl>
        <p v-if="notice" role="status">{{ notice }}</p>
        <footer>
          <button v-if="!account.demo" class="button" @click="switchMode('password')"><KeyRound :size="16"/>修改密码</button>
          <small v-else>演示账号不支持修改密码</small>
          <button class="text-button exit" @click="emit('logout')"><LogOut :size="16"/>退出登录</button>
        </footer>
      </template>
      <form v-else-if="editing" class="form" @submit.prevent="save">
        <div class="palette">
          <button type="button" class="button avatar-upload" :disabled="choosingAvatar" @click="$refs.avatarFile.click()">{{ choosingAvatar ? '正在读取…' : '更换头像' }}</button>
          <input ref="avatarFile" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="chooseAvatar">
          <button v-if="draft.avatar" type="button" class="text-button" :disabled="choosingAvatar" @click="draft.avatar = ''">恢复默认头像</button>
        </div>
        <div v-if="!draft.avatar" class="palette">头像颜色
          <button v-for="(color, label) in colors" :key="label" type="button" :aria-label="label" :aria-pressed="draft.color===color" :style="{backgroundColor:color}" @click="draft.color=color"><Check v-if="draft.color===color" :size="16"/></button>
        </div>
        <label>昵称<input v-model.trim="draft.nickname" maxlength="20" :placeholder="user.name || '同学'"></label>
        <label>专业<input v-model.trim="draft.major" maxlength="50" placeholder="填写专业名称"></label>
        <label>班级<input v-model.trim="draft.group" maxlength="40" placeholder="填写所在班级"></label>
        <small>以上资料仅保存在此浏览器，学号和学校由学校统一管理。</small>
        <footer><button class="button" type="button" @click="switchMode('view')">取消</button><button class="button primary" :disabled="choosingAvatar">保存修改</button></footer>
      </form>
      <form v-else class="form" @submit.prevent="changePassword">
        <label>当前密码<input v-model="password.current" type="password" autocomplete="current-password" required></label>
        <label>新密码<input v-model="password.next" type="password" autocomplete="new-password" required placeholder="至少 12 个字符"></label>
        <label>确认新密码<input v-model="password.repeat" type="password" autocomplete="new-password" required></label>
        <small>修改成功后需重新登录。</small>
        <footer><button class="button" type="button" :disabled="saving" @click="switchMode('view')">取消</button><button class="button primary" :disabled="saving">确认修改</button></footer>
      </form>
      <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
    </div>
  </Modal>
</template>

<style scoped>
.profile { display:grid; gap:18px; width:min(444px,calc(100vw - 76px)); overflow-wrap:anywhere }
header,footer,.palette,.text-button { display:flex; align-items:center; gap:9px }
header { background:#f5f7fb; padding:14px; border-radius:14px }
header b { display:grid; place-items:center; width:48px; height:48px; border-radius:50%; color:#263f72; font-size:21px; flex:none }
header .text-button { margin-left:auto; flex:none }
dl { display:grid; grid-template-columns:80px 1fr; gap:16px; margin:0 6px; font-size:14px }
dt { color:var(--muted) }
dd { margin:0 }
.palette button[aria-pressed] { display:grid; place-items:center; border:0; border-radius:50%; width:28px; height:28px; padding:0 }
footer { border-top:1px solid var(--line); padding-top:15px; justify-content:space-between; flex-wrap:wrap }
.exit { color:#a13c36 }
[role=status] { color:#267052; font-size:14px }
@media(max-width:430px){ header { flex-wrap:wrap; padding:10px } .palette { gap:6px; font-size:14px } }
</style>
