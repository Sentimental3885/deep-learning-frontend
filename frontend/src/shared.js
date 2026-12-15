import { ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

export const zh = 'zh-CN'
export const timezone = 'Asia/Shanghai'
export const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const rows = value => value?.items ?? (Array.isArray(value) ? value : [])
export function titleOf(value) { return value?.assignmentTitle ?? value?.title ?? value?.courseName ?? value?.name ?? '未命名' }
export function teachersOf(value) {
  return (value?.teachers ?? []).map(teacher => typeof teacher === 'string' ? teacher : teacher.name ?? teacher.teacherName).filter(Boolean).join('、') || '授课信息待更新'
}
export const person = value => value?.name || value?.authorName || value?.stid || '同学'
export const idOf = value => value?.userId ?? value?.id
export const statusText = value => ({ NOT_SUBMITTED: '待提交', SUBMITTED: '已提交', GRADED: '已评分', ANSWERED: '已回复', PENDING: '待提交', COMPLETED: '已完成' })[value] ?? '待提交'
export const coursePath = id => '/courses/' + id
const courseColors = ['sky', 'pink', 'sage', 'sand', 'lilac', 'teal']
export const courseColor = offeringId => courseColors[(Number(offeringId) - 1) % courseColors.length] ?? 'sky'
export const assignmentPath = (offeringId, assignmentId) => coursePath(offeringId) + '/assignments/' + assignmentId
export const assignmentTarget = (assignment, ending = '') => assignmentTargetPath(assignment.offeringId, assignment.assignmentId ?? assignment.id, ending)
function assignmentTargetPath(offeringId, assignmentId, ending) {
  return assignmentPath(offeringId, assignmentId) + (ending ? '/' + ending : '')
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
export const dayKey = date => dayFormat.format(date)
export const today = () => dayKey(new Date())
export function shiftDay(date, offset) {
  const result = new Date(date + 'T00:00:00Z')
  result.setUTCDate(result.getUTCDate() + offset)
  return result.toISOString().slice(0, 10)
}
export function weekStartOf(date) {
  return shiftDay(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7))
}
export const thisWeek = () => weekStartOf(today())
export const dateLabel = date => Number(date.slice(5, 7)) + ' 月 ' + Number(date.slice(8, 10)) + ' 日'
export function weekDays(start) { return weekdays.map((weekday, index) => ({ weekday, date: shiftDay(start, index) })) }
export function weekLabel(start) {
  return dateLabel(start) + ' — ' + dateLabel(shiftDay(start, 6))
}
export function timeLabel(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(zh, { timeZone: timezone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
}
export function sizeLabel(bytes) {
  if (bytes == null || bytes === '' || !Number.isFinite(Number(bytes)) || Number(bytes) < 0) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}
export const minutesLabel = minutes => ((minutes ?? 0) / 60).toFixed(2).replace(/\.?0+$/, '') + ' h'
export const markdown = value => DOMPurify.sanitize(marked.parse(value || '', { breaks: true }))

export function useLoad(keys, loader, initial = null) {
  const data = ref(initial)
  const busy = ref(true)
  const error = ref('')
  let latest = 0
  async function load() {
    const version = ++latest
    busy.value = true
    error.value = ''
    try {
      const result = await loader()
      if (version === latest) data.value = result
    } catch (failure) {
      if (version === latest) {
        error.value = failure.message
        data.value = initial
      }
    } finally {
      if (version === latest) busy.value = false
    }
  }
  watch(keys, load, { immediate: true })
  return { data, busy, error, load }
}

export function useAction() {
  const saving = ref(false)
  const actionError = ref('')
  async function run(action) {
    if (saving.value) return false
    saving.value = true
    actionError.value = ''
    try {
      await action()
      return true
    } catch (failure) {
      actionError.value = failure.message
      return false
    } finally {
      saving.value = false
    }
  }
  return { saving, actionError, run }
}
