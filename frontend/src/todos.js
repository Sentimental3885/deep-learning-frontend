import { computed, onUnmounted, ref, watch } from 'vue'
import { get, patch, post, session } from './api'
import { rows, useLoad, useAction } from './shared'

export const priorities = ['较低','普通','重要','紧急']
export const cycles = { once:'不重复', daily:'每天', weekday:'每个工作日', weekly:'每周', monthly:'每月' }
export const blank = () => ({ at:'', priority:1, cycle:'once', tags:[] })
export function localTime(timestamp) {
  const d = new Date(timestamp)
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}

// Always calculate from the original calendar date so Jan 31 → Feb 28 → Mar 31.
function nextAfter({at,cycle}, after) {
  const start=new Date(at)
  const date=new Date(after)
  date.setHours(start.getHours(),start.getMinutes(),0,0)
  if(cycle==='monthly'){
    date.setDate(1)
    for(let i=0;i<2;i++){
      const last=new Date(date.getFullYear(),date.getMonth()+1,0).getDate()
      date.setDate(Math.min(last,start.getDate()))
      if(date.getTime()>after) break
      date.setDate(1)
      date.setMonth(date.getMonth()+1)
    }
  } else {
    if(date.getTime()<=after) date.setDate(date.getDate()+1)
    if(cycle==='weekly') date.setDate(date.getDate()+(start.getDay()-date.getDay()+7)%7)
    if(cycle==='weekday') while([0,6].includes(date.getDay())) date.setDate(date.getDate()+1)
  }
  return localTime(date)
}

export function useTodos(enabled=()=>true) {
  const key=computed(()=> 'study-todos-v1:'+ (session.account?.demo?'demo':'user-'+session.account?.user?.userId))
  const extras=ref({})
  const now=ref(Date.now())
  const {saving,actionError,run}=useAction()
  function read(){
    try { extras.value=JSON.parse(localStorage.getItem(key.value)) || {} }
    catch { actionError.value='无法读取本地提醒，请检查浏览器存储权限。' }
  }
  watch(key,read,{immediate:true})
  function save(id,meta) {
    const next={...extras.value,[id]:meta}
    try { localStorage.setItem(key.value,JSON.stringify(next)) }
    catch { throw new Error('提醒设置未保存，请检查浏览器存储空间。') }
    extras.value=next
  }
  const {data,busy,error,load}=useLoad([enabled,key],async()=>{
    const items=[]
    if(!enabled()) return items
    for(let page=1;;page++){
      const result=await get('/learning/todos',{page,size:100})
      items.push(...rows(result))
      if(!rows(result).length || items.length>=(result.total??items.length)) break
    }
    return items
  },[])
  const list=computed(()=>data.value.map(todo=>{
    const meta={...blank(),...extras.value[todo.id]}
    const time=meta.snooze || Date.parse(meta.at)
    return {...todo,meta,time,date:meta.snooze?localTime(time).slice(0,10):meta.at?.slice(0,10)||todo.date}
  }))
  const pending=computed(()=>list.value.filter(t=>!t.completed))
  const due=computed(()=>pending.value.filter(t=>!t.meta.dismissed && t.time<=now.value)
    .sort((a,b)=>b.meta.priority-a.meta.priority || a.time-b.time))
  async function update(todo,completed) {
    const result=await patch('/learning/todos/'+todo.id,{completed})
    Object.assign(data.value.find(t=>t.id===todo.id) || {},result.todo)
  }
  const changing = ref(null)
  async function toggle(todo) {
    if (saving.value) return false
    changing.value = todo.id
    const ok = await run(async()=>{
      const meta={...todo.meta}
      const completing=!todo.completed
      if(meta.at){
        meta.snooze=null
        meta.dismissed=false
        if(completing && meta.cycle!=='once'){
          meta.previous=meta.at
          meta.at=nextAfter(meta,Math.max(Date.now(),Date.parse(meta.at)))
        } else if(!completing && meta.previous){
          meta.at=meta.previous
          delete meta.previous
        }
      }
      await update(todo,completing)
      if(meta.at) save(todo.id,meta)
    })
    changing.value = null
    return ok
  }
  function remind(todo,later) {
    return run(()=>{
      const meta={...todo.meta,snooze:later?Date.now()+600000:null}
      if(!later){
        if(meta.cycle==='once') meta.dismissed=true
        else meta.at=nextAfter(meta,Date.now())
      }
      save(todo.id,meta)
    })
  }
  function store(id,content,settings) {
    return run(async()=>{
      const existing=list.value.find(t=>t.id===id)
      if(!existing){
        const todo=await post('/learning/todos',{content})
        data.value.unshift(todo)
        id=todo.id
      }
      const old=existing?.meta
      const unchanged=old && old.at===settings.at && old.cycle===settings.cycle
      if(existing?.completed && !unchanged && settings.at) await update(existing,false)
      save(id,{...(unchanged?old:{}),...settings})
      now.value=Date.now()
    })
  }
  const tick=()=>{now.value=Date.now()}
  let retryAt=0
  watch([now,list,saving],async()=>{
    if(!enabled() || saving.value || busy.value || now.value<retryAt) return
    const ready=list.value.filter(t=>t.completed && t.meta.previous && t.meta.cycle!=='once' && t.time<=now.value)
    if(!ready.length) return
    retryAt=Date.now()+30000
    const ok=await run(async()=>{
      for(const todo of ready){
        await update(todo,false)
        const meta={...todo.meta}
        delete meta.previous
        save(todo.id,meta)
      }
    })
    if(ok) retryAt=0
  })
  const timer=setInterval(tick,1000)
  function sync(event){
    if(event.key===key.value){read();load()}
  }
  window.addEventListener('storage',sync)
  window.addEventListener('focus',tick)
  onUnmounted(()=>{
    clearInterval(timer)
    window.removeEventListener('storage',sync)
    window.removeEventListener('focus',tick)
  })
  return {list,pending,due,busy,error,load,changing,toggle,store,remind,saving,actionError}
}
