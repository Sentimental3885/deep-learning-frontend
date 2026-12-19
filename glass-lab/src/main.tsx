import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bell, BookOpen, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3,
  ListChecks, Moon, NotebookPen, Sun,
} from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button'
import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator } from '@/components/liquid-glass/glass-button-group'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { GlassSearch } from '@/components/liquid-glass/glass-search'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { courses, options, tasks, views, type Task, type View } from './tasks'
import { readPlans, savePlan } from './plans'
import brand from './brand.webp'
import campus from './campus.webp'
import './styles.css'

const layers = [
  { value: 'task', label: '作业', icon: <ListChecks />,
    items: tasks.map(t => ({ value: t.id, label: t.title, description: t.course })) },
  { value: 'course', label: '课程', icon: <BookOpen />,
    items: courses.map(label => ({ value: label, label })) },
]
const today = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).replace('星期', ' 星期')
const all = options[0].value
const statusKey = 'dl-glass-lab:completed'

function initialDone(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(statusKey) ?? '["103"]')
    if (Array.isArray(ids)) return tasks.filter(t => ids.includes(t.id)).map(t => t.id)
  } catch { /* 浏览器禁止存储时仍可在本次会话中操作。 */ }
  return ['103']
}

function Topbar({ next, open }: { next?: Task, open: (task: Task) => void }) {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])
  return <header className="topbar">
    <div className="wrap flex items-center justify-between">
      <div className="flex items-center gap-3">
        <img className="brand" src={brand} alt="Deep Learning" />
        <span className="lab-label">交互实验</span>
      </div>
      <div className="flex items-center gap-3">
        <GlassPopover>
          <GlassPopoverTrigger aria-label="学习提醒" className="w-12 !px-0"><Bell /></GlassPopoverTrigger>
          <GlassPopoverContent over="edge" align="end">
            <GlassPopoverTitle>学习提醒</GlassPopoverTitle>
            <GlassPopoverDescription>{next ? next.title + ' · ' + next.day + ' ' + next.time + ' 截止' : '全部学习任务已完成。'}</GlassPopoverDescription>
            {next && <GlassPopoverClose variant="solid" onClick={() => open(next)}>查看任务</GlassPopoverClose>}
            <GlassPopoverClose>关闭</GlassPopoverClose>
          </GlassPopoverContent>
        </GlassPopover>
        <GlassButton size="lg" className="w-12 !px-0" aria-label={dark ? '切换浅色主题' : '切换深色主题'}
          onClick={() => setDark(!dark)} icon={dark ? <Sun /> : <Moon />} />
        <span className="avatar" aria-label="张同学">张</span>
      </div>
    </div>
  </header>
}

function Progress({ count }: { count: number }) {
  const percent = Math.round(count / tasks.length * 100)
  return <GlassCard className="flex items-center gap-4 rounded-[22px] p-5 max-[600px]:gap-2.5 max-[600px]:p-3" tint={0.64}>
    <div className="progress-ring">
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r="28" stroke="currentColor" opacity=".14" />
        <circle cx="32" cy="32" r="28" transform="rotate(-90 32 32)" stroke="var(--blue)" pathLength="100" strokeDasharray={percent + ' 100'} strokeLinecap="round" />
      </svg>
      <strong>{percent}%</strong>
    </div>
    <div><h2 className="font-semibold">学习进度</h2><p className="mt-1 text-sm">已完成 {count} / {tasks.length} 项</p></div>
  </GlassCard>
}

function App() {
  const [course, setCourse] = useState(all)
  const [view, setView] = useState<View>('all')
  const [selected, setSelected] = useState(tasks[0].id)
  const [done, setDone] = useState(initialDone)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const detail = useRef<HTMLElement>(null)
  useEffect(() => {
    readPlans().then(setNotes).catch(() => toast.error('无法读取本机计划')).finally(() => setLoading(false))
  }, [])
  const remaining = tasks.filter(t => !done.includes(t.id))
  const visible = tasks.filter(t => (course === all || t.course === course) &&
    (view === 'all' || done.includes(t.id) === (view === 'done')))
  const task = visible.find(t => t.id === selected) ?? visible[0]
  const note = notes[task?.id] ?? ''

  function choose(id: string) {
    setSelected(id)
    if (matchMedia('(max-width: 820px)').matches) {
      requestAnimationFrame(() => detail.current?.focus())
    }
  }
  function openTask(t: Task) {
    setCourse(all)
    setView('all')
    choose(t.id)
  }
  function filterCourse(value: string | null) {
    setCourse(value ?? all)
    setView('all')
    setSelected('')
  }
  function step(offset: number) {
    const index = (visible.indexOf(task) + offset + visible.length) % visible.length
    setSelected(visible[index].id)
  }
  function mark(checked: boolean) {
    const ids = checked ? [...done, task.id] : done.filter(id => id !== task.id)
    setDone(ids)
    try {
      localStorage.setItem(statusKey, JSON.stringify(ids))
      toast.success(checked ? '已标记完成' : '已恢复为待完成', { description: task.title })
    } catch {
      toast.warning('已更新，仅在本次会话中有效')
    }
  }

  return <>
    <Topbar next={remaining[0]} open={openTask} />
    <main className="wrap">
      <section className="campus">
        <img className="scene" src={campus} alt="" />
        <div className="shade" />
        <div className="welcome">
          <p className="flex items-center gap-2 text-sm font-medium"><CalendarDays size={16} />{today}</p>
          <h1>学习乐园</h1>
          <p>张同学，{remaining.length ? '还有 ' + remaining.length + ' 项学习任务待完成。' : '今天的任务都完成了！'}</p>
          <div className="filters">
            <GlassSearch label="搜索作业或课程" placeholder="搜索作业或课程" empty="没有匹配的作业或课程"
              className="!w-full" layers={layers} onAction={(item, layer) => {
                if (layer.value === 'course') filterCourse(item.value)
                else openTask(tasks.find(t => t.id === item.value)!)
              }} />
            <GlassSelect label={<span className="sr-only">筛选课程</span>} options={options}
              value={course} onValueChange={filterCourse} className="!w-full !gap-0" />
          </div>
        </div>
        <div className="progress"><Progress count={done.length} /></div>
      </section>

      <div className="workspace">
        <section className="panel">
          <div className="panel-head">
            <h2><ListChecks />学习任务</h2>
            <GlassTabs aria-label="任务状态" options={views} value={view} onValueChange={setView} />
          </div>
          <ul className="tasks">
            {visible.map(t => {
              const completed = done.includes(t.id)
              return <li key={t.id}>
                <button className="task" aria-pressed={task === t} onClick={() => choose(t.id)}>
                  <span className={'subject ' + t.color}><t.icon size={21} /></span>
                  <span className="title"><strong>{t.title}</strong><small>{t.course} · {t.id === '102' ? '小组作业' : '个人作业'}</small></span>
                  {completed ? <span className="status complete"><CheckCircle2 />已完成</span> :
                    <span className={'status ' + (t.day === '今天' || t.day === '前天' ? 'urgent' : '')}><Clock3 />{t.day} {t.time}</span>}
                  <ChevronRight className="arrow" size={16} />
                </button>
              </li>
            })}
          </ul>
          {!task && <div className="empty">此筛选下没有任务<button onClick={() => filterCourse(all)}>显示全部任务</button></div>}
        </section>
        <section className="panel detail" tabIndex={-1} aria-label="任务详情" ref={detail}>
          <div className="panel-head">
            <h2><NotebookPen />任务详情</h2>
            <GlassButtonGroup aria-label="浏览任务" disabled={visible.length < 2} className="bg-[#edf2fb] text-[#254bb1] dark:bg-[#304464] dark:text-white">
              <GlassButtonGroupItem aria-label="上一项" onClick={() => step(-1)}><ChevronLeft /></GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem aria-label="下一项" onClick={() => step(1)}><ChevronRight /></GlassButtonGroupItem>
            </GlassButtonGroup>
          </div>
          {task ? <>
            <div aria-live="polite">
              <h3>{task.title}</h3>
              <p className="meta">{task.course}　·　{task.day} {task.time} 截止</p>
              <p className="brief">{task.brief}</p>
            </div>
            <label className="plan">我的学习计划
              <textarea rows={3} maxLength={500} disabled={loading} value={note} placeholder="写下下一步要做的事…"
                onChange={e => setNotes({ ...notes, [task.id]: e.target.value })} />
            </label>
            <div className="actions">
              <Switch label={done.includes(task.id) ? '已完成' : '标记完成'} color="#254bb1" checked={done.includes(task.id)} onChange={mark} />
              <GlassActionButton material="tinted" className="bg-[#254bb1] text-white" disabled={loading}
                resetKey={JSON.stringify([task.id, note])} pendingLabel="保存中" successLabel="已保存" errorLabel="重试保存"
                onAction={async () => {
                  await savePlan(task.id, note)
                  toast.success('计划已保存到本机', { description: task.title })
                }} onActionError={() => toast.error('保存失败，请检查浏览器存储权限')}>保存计划</GlassActionButton>
            </div>
          </> : <p className="empty">请先选择一项任务</p>}
        </section>
      </div>
      <footer>Liquid Glass 交互实验 · 示例作业，计划和完成状态仅保存在本机</footer>
    </main>
    <GlassToaster side="bottom" title="学习动态" labels={{ less: '收起', clear: '清空' }} />
  </>
}

createRoot(document.getElementById('root')!).render(<App />)

