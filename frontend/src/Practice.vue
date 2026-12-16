<script setup>
import { computed, ref, watch } from 'vue'
import { session } from './api'
const props = defineProps({ questions:Array, bank:String })
const all = props.questions.map((_,i)=>i)
const key = ['practice',session.account?.demo?'demo':session.account?.user?.userId,props.bank].join(':')
const version = JSON.stringify(props.questions)
let saved
try {
  const data=JSON.parse(sessionStorage.getItem(key))
  if(data?.version===version) saved=data
} catch {}
const order=ref(saved?.order ?? all)
const at=ref(saved?.at ?? 0)
const answers=ref(saved?.answers ?? {})
const submitted=ref(saved?.submitted ?? false)
const current=computed(()=>order.value[at.value])
const question=computed(()=>props.questions[current.value])
const wrong=computed(()=>order.value.filter(i=>answers.value[i]!==props.questions[i].answer))
const remaining=computed(()=>order.value.filter(i=>answers.value[i]==null).length)
watch([order,at,answers,submitted],()=>{
  try { sessionStorage.setItem(key,JSON.stringify({version,order:order.value,at:at.value,answers:answers.value,submitted:submitted.value})) } catch {}
},{deep:true})
function reset(indices) {
  order.value=[...indices]
  answers.value={}
  submitted.value=false
  at.value=0
}
function finish(){
  submitted.value=true
  at.value=Math.max(0,order.value.indexOf(wrong.value[0]))
}
</script>
<template>
  <div class="split">
    <strong aria-live="polite">{{ submitted ? '答对 '+(order.length-wrong.length)+' / '+order.length+' 题' : '第 '+(at+1)+' / '+order.length+' 题 · 单选' }}</strong>
    <small>{{ submitted?'查看逐题解析':remaining?'剩余 '+remaining+' 题':'已全部作答' }}</small>
  </div>
  <div class="toolbar">
    <button v-for="(id,i) in order" :key="id" class="button" :class="{picked:answers[id]!=null,miss:submitted && wrong.includes(id)}" :aria-current="i===at?'step':undefined" @click="at=i">{{ i+1 }}{{ submitted ? wrong.includes(id)?' ×':' ✓':'' }}</button>
  </div>
  <h3>{{ question.prompt }}</h3>
  <label v-for="(option,i) in question.options" :key="i" class="check"
    :class="{picked:submitted?i===question.answer:answers[current]===i,miss:submitted && answers[current]===i && i!==question.answer}">
    <input v-model="answers[current]" type="radio" :value="i" name="choice" :disabled="submitted">
    {{ String.fromCharCode(65+i) }}. {{ option }}
  </label>
  <p v-if="submitted" class="prewrap"><b>正确答案 {{ String.fromCharCode(65+question.answer) }}</b>　{{ question.explanation }}</p>
  <div class="toolbar">
    <button class="button" :disabled="!at" @click="at--">上一题</button>
    <button v-if="at<order.length-1" class="button" @click="at++">下一题</button>
    <button v-if="!submitted" class="button primary" :disabled="remaining>0" @click="finish">交卷看解析</button>
    <template v-else>
      <button v-if="wrong.length" class="button primary" @click="reset(wrong)">重做错题</button>
      <button class="button" @click="reset(all)">整套重练</button>
    </template>
  </div>
</template>
<style scoped>
.check{padding:12px;border:1px solid var(--line);border-radius:10px;cursor:pointer;overflow-wrap:anywhere}
.picked{background:#e8f3e9;border-color:#79a584;color:#225539}
.miss{background:#fff1eb;border-color:#df927b;color:#97422b}
[aria-current]{outline:2px solid var(--blue);outline-offset:2px}
</style>
