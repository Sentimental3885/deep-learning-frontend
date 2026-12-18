<script setup>
import FeedbackList from './FeedbackList.vue'
import { vTaskFeedback } from './motion'
import { computed, ref } from 'vue'
import { Bell, Plus, Repeat2, SlidersHorizontal } from 'lucide-vue-next'
import { blank, cycles, localTime, priorities } from './todos'
const emit = defineEmits(['saved'])
const props=defineProps({todos:Object})
const {list,pending,due,store,toggle,changing,saving,actionError,busy,error,load}=props.todos
const form=ref(null)
const reminderTime=ref()
const filter=ref('全部')
const tag=ref('')
const priority=ref('')
const search=ref('')
const tags=computed(()=>[...new Set(list.value.flatMap(t=>t.meta.tags))])
const visible=computed(()=>list.value.filter(t=>
  (filter.value==='全部'||(filter.value==='已完成'?t.completed:filter.value==='待提醒'?(!t.completed&&t.meta.at&&!t.meta.dismissed):!t.completed)) &&
  (!tag.value||t.meta.tags.includes(tag.value)) && (priority.value===''||priority.value===t.meta.priority) &&
  [t.content,...t.meta.tags].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
  .sort((a,b)=>Number(a.completed)-Number(b.completed)||b.meta.priority-a.meta.priority||(a.time||Infinity)-(b.time||Infinity)))
function open(todo) {
  actionError.value=''
  const meta=todo?.meta || blank()
  form.value={id:todo?.id,content:todo?.content||'',at:meta.at,cycle:meta.cycle,priority:meta.priority,tags:meta.tags.join('，')}
}
function quick(minutes) {
  form.value.at=localTime(Math.ceil(Date.now()/60000)*60000+minutes*60000)
}
async function submit(){
  const {id,content,at,cycle,priority,tags}=form.value
  if(!content.trim()) return
  if(cycle==='weekday' && [0,6].includes(new Date(at).getDay())){
    actionError.value='请选择周一至周五作为首次提醒日期。'
    reminderTime.value.focus()
    return
  }
  if(await store(id,content.trim(),{at,cycle,priority,tags:[...new Set(tags.split(/[,，、\s#]+/).filter(Boolean))]})){
    form.value=null
    emit('saved', id == null ? '已添加待办' : '待办设置已保存')
    if(id==null){filter.value='全部';tag.value='';search.value='';clearPriority()}
  }
}
function clearPriority(){priority.value=''}
</script>
<template>
  <div class="toolbar board-head">
    <strong role="status">{{ pending.length }} 项未完成</strong>
    <small>已完成 {{ list.length-pending.length }} / {{ list.length }}</small>
    <button class="button primary" :disabled="saving||busy" @click="open()"><Plus :size="17"/>添加待办</button>
  </div>
  <div class="toolbar filters">
    <input type="search" v-model="search" placeholder="搜索待办或标签" aria-label="搜索待办">
    <select v-model="filter" aria-label="任务状态"><option v-for="v in ['全部','未完成','待提醒','已完成']" :key="v">{{ v }}</option></select>
    <select v-model="priority" aria-label="筛选重要程度"><option value="">全部重要程度</option><option v-for="(v,i) in priorities" :value="i" :key="v">{{ v }}</option></select>
    <select v-model="tag" aria-label="筛选标签"><option value="">全部标签</option><option v-for="v in tags" :key="v">{{ v }}</option></select>
  </div>
  <p v-if="actionError && !form" class="error" role="alert">{{ actionError }}</p>
  <LoadState :busy="busy" :error="error" @retry="load">
    <FeedbackList>
      <div class="line split task" v-for="todo in visible" :key="todo.id">
        <div>
          <label v-task-feedback="todo.completed" class="check" :aria-busy="changing===todo.id"><input type="checkbox" :checked="todo.completed" :aria-disabled="saving" @click.prevent="toggle(todo)"><strong :class="{done:todo.completed}">{{ todo.content }}</strong></label>
          <div class="toolbar meta">
            <span class="level" :data-level="todo.meta.priority">{{ priorities[todo.meta.priority] }}</span>
            <span v-if="todo.meta.at" :class="{urgent:due.includes(todo)}"><Bell :size="14"/>
              {{ todo.meta.snooze?'已推迟至':todo.meta.dismissed?'已关闭':todo.completed && todo.meta.previous?'下次':due.includes(todo)?'已到时':'' }}
              {{ localTime(todo.time).replace('T',' ') }}
            </span>
            <span v-if="todo.meta.cycle!=='once'"><Repeat2 :size="14"/> {{ cycles[todo.meta.cycle] }}</span>
            <button v-for="v in todo.meta.tags" :key="v" class="text-button" @click="tag=v">#{{ v }}</button>
          </div>
        </div>
        <button class="icon-button" :aria-label="'设置 '+todo.content" title="编辑提醒、重要程度和标签" :disabled="saving" @click="open(todo)"><SlidersHorizontal :size="16"/></button>
      </div>
    </FeedbackList>
    <LoadState v-if="!visible.length" empty :message="list.length?'没有符合条件的待办':'还没有待办，添加一项开始。'"/>
  </LoadState>
  <Modal v-if="form" :title="form.id==null?'添加待办':'待办设置'" :locked="saving" @close="form=null">
    <form class="form" @submit.prevent="submit">
      <label>待办内容<input v-model="form.content" :readonly="form.id!=null" placeholder="例如，整理 Web 课程笔记" required></label>
      <fieldset><legend>重要程度</legend><div class="toolbar">
        <button v-for="(v,i) in priorities" :key="v" type="button" class="level" :data-level="i" :aria-pressed="form.priority===i" @click="form.priority=i">{{ v }}</button>
      </div></fieldset>
      <label>提醒时间<input ref="reminderTime" type="datetime-local" v-model="form.at" :required="form.cycle!=='once'"></label>
      <div class="toolbar">
        <button type="button" class="text-button" @click="quick(10)">10 分钟后</button>
        <button type="button" class="text-button" @click="quick(60)">1 小时后</button>
        <button type="button" class="text-button" @click="form.at='';form.cycle='once'">不提醒</button>
      </div>
      <label>重复周期<select v-model="form.cycle"><option v-for="(name,key) in cycles" :key="key" :value="key">{{ name }}</option></select></label>
      <small v-if="form.cycle!=='once'">完成后会在下次提醒时自动恢复为未完成。{{ form.cycle==='monthly'?'当月没有对应日期时，按月末提醒。':'' }}</small>
      <label>标签<input v-model="form.tags" placeholder="用逗号或空格分隔，例如 复习，Web技术"></label>
      <small v-if="list.find(t=>t.id===form.id)?.completed && form.at">更改提醒日期或周期后，这项待办将重新开启。</small>
      <small>使用本机时间。提醒设置保存在当前浏览器，到点或下次打开首页时显示。</small>
      <p v-if="actionError" role="alert" class="error">{{ actionError }}</p>
      <button class="button primary" :aria-busy="saving" :disabled="saving||!form.content.trim()">保存待办</button>
    </form>
  </Modal>
</template>
<style scoped>
.board-head .button{margin-left:auto}
.filters{padding:15px 0;border-bottom:1px solid var(--line)}
.filters input{flex:1 1 190px}
.meta{margin:7px 0 0 26px;color:var(--muted);font-size:.82rem}
.meta button{font-size:inherit}
.task strong,.meta button{overflow-wrap:anywhere}
.check{cursor:pointer}
.level{border:0;border-radius:6px;background:#edf1f7;color:#51617c;padding:4px 9px}
.level[data-level="1"]{background:#e3f0e9;color:#2f664a}
.level[data-level="2"]{background:#fff1d9;color:#87511a}
.level[data-level="3"]{background:#ffe7e4;color:#9c3128}
button.level{padding:8px 12px}
.level[aria-pressed=true]{box-shadow:inset 0 0 0 2px currentColor}
fieldset{border:0;padding:0;margin:0;min-width:0}
legend{margin-bottom:7px;font-weight:600}
</style>
