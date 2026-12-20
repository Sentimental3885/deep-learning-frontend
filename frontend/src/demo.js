import { withProgress } from './groupProgress'
import { sampleMaterials, sampleDownload } from './courseSamples'
import { ApiError, requestId } from './api'
import { shiftDay, weekDays, thisWeek, today } from './shared'

const key = 'deep-sleep-study-demo-v1'
const termName = '2026–2027 学年第一学期'
const terms = [
  { id: 1, name: termName, current: true },
  { id: 2, name: '2025–2026 学年第二学期', current: false },
]
const courses = [
  ['WEB', 'Web 技术', '王老师'], ['STA', '概率与统计', '李老师'], ['CO', '计算机组成原理', '周老师'],
  ['DS', '数据结构', '陈老师'], ['MATH', '网安数学基础', '刘老师'], ['CYS', '网络空间安全导读', '赵老师'],
].map(([code, courseName, teacher], index) => ({ id: index + 1, code, courseName, termId: 1, termName, teachers: [{ name: teacher }] }))
courses.push({ id: 7, code: 'NET', courseName: '计算机网络', termId: 1, termName, teachers: [{ name: '杨老师' }] })
const members = [{ userId: 1, name: '张同学' }, { userId: 2, name: '王同学' }, { userId: 3, name: '刘同学' }]
const now = () => new Date().toISOString()
const due = (offset, time) => shiftDay(today(), offset) + 'T' + time + ':00+08:00'
const assignments = [
  [101, 1, '项目需求文档', 'INDIVIDUAL', 0, '23:59'],
  [102, 1, '小组项目 · 学生端原型', 'GROUP', 1, '20:00'],
  [103, 1, 'HTML 页面练习', 'INDIVIDUAL', -2, '23:59'],
  [104, 4, '链表操作练习', 'INDIVIDUAL', 2, '21:00'],
  [105, 2, '条件概率练习', 'INDIVIDUAL', 4, '18:00'],
].map(([id, offeringId, title, type, offset, time]) => ({
  id, assignmentId: id, offeringId, title, type, dueAt: due(offset, time), maxScore: 100,
  groupId: type === 'GROUP' ? 1 : undefined,
  courseName: courses.find(course => course.id === offeringId).courseName,
  requirements: type === 'GROUP' ? '以小组为单位完成学生端原型，交付页面图和交互说明。\n在共享空间上传各自负责的阶段成果，组长整理后统一提交。' : '完成本次课程的练习，整理过程与结论。\n请在截止时间前提交作业，文件名包含姓名及作业名称。',
  submissionInstructions: '支持上传文件，也可填写文字说明。',
  gradingInstructions: '按内容完整性、正确性和表达清晰度评分。',
}))
const materials = courses.flatMap(sampleMaterials)
const feedback = { submissionId: 501, score: 92, maxScore: 100, comment: '页面结构清晰。建议给表单控件补上关联的标签。', publishedAt: now() }
const seed = () => ({
  next: 600, joined: [1, 2, 3, 4, 5, 6], capacity: { weekdayMinutes: 120, weekendMinutes: 180 }, leader: 1,
  todos: [{ id: 1, content: '完成页面原型', completed: false }, { id: 2, content: '整理数据库字段', completed: false }, { id: 3, content: '和组员确认分工', completed: false }],
  plans: [{ id: 1, title: '整理 Web 技术课程笔记', date: today(), estimatedMinutes: 60 }],
  notebooks: [{ id: 1, offeringId: 1, courseName: 'Web 技术', notes: [{ id: 1, title: 'Vue 组件课堂笔记', content: '# 组件通信\n\n- 父组件通过 props 传入数据。\n- 子组件通过事件通知父组件。', starred: false, version: 1, updatedAt: now() }] }],
  questions: [{ id: 1, offeringId: 1, title: '课设的需求说明要包括哪些内容？', description: '想确认提交时需要说明哪些部分。', status: 'ANSWERED', authorName: '张同学', reply: { content: '请说明用户角色、核心功能及主要页面跳转。' }, createdAt: now() }],
  submissions: { 103: { id: 501, assignmentId: 103, description: '已完成 HTML 页面练习。', attachments: [], submittedAt: due(-3, '19:00') } },
  tasks: [{ id: 1, title: '绘制学生端页面原型', assigneeUserId: 1, status: 'PENDING' }, { id: 2, title: '整理接口与字段', assigneeUserId: 2, status: 'COMPLETED' }, { id: 3, title: '汇总页面跳转图', assigneeUserId: 3, status: 'PENDING' }],
  notices: [
    { id: 1, type: 'GRADE_PUBLISHED', title: 'HTML 页面练习已发布评分', createdAt: now(), target: { offeringId: 1, assignmentId: 103, submissionId: 501 } },
    { id: 2, type: 'QUESTION_REPLIED', title: '老师回复了你的课程提问', createdAt: now(), target: { offeringId: 1, questionId: 1 } },
  ],
  artifacts: [], chats: [], files: {},
})
let state
try { state = JSON.parse(localStorage.getItem(key)) || seed() } catch { state = seed() }
const persist = () => localStorage.setItem(key, JSON.stringify(state))
window.addEventListener('storage', event => {
  if (event.key === key && event.newValue) state = JSON.parse(event.newValue)
})
const newId = () => ++state.next
const bad = (message, status = 400) => { throw new ApiError(message, status) }
const find = (values, id) => values.find(item => item.id === Number(id)) ?? bad('该记录不存在或不可访问。', 404)
const page = (values, query) => {
  const page = Number(query.page ?? 1), size = Number(query.size ?? 20)
  return { items: values.slice((page - 1) * size, page * size), total: values.length, page, size }
}
const cursor = (values, query, chronological = false) => {
  const limit = Number(query.limit ?? 20)
  const filtered = query.beforeId ? values.filter(item => item.id < Number(query.beforeId)) : values
  const items = filtered.slice(0, limit)
  const nextBeforeId = filtered.length > limit ? items.at(-1).id : null
  return { items: chronological ? items.reverse() : items, nextBeforeId }
}
const assignmentStatus = assignment => ({
  ...assignment,
  submissionStatus: assignment.id === 103 ? 'GRADED' : state.submissions[assignment.id] ? 'SUBMITTED' : 'NOT_SUBMITTED',
  feedbackAvailable: assignment.id === 103,
  ...(assignment.type === 'GROUP' ? { groupSummary: groupSummary() } : {}),
})
const pending = () => assignments.filter(item => !state.submissions[item.id])
const remaining = () => state.todos.filter(todo => !todo.completed).length
const groupSummary = () => ({
  id: 1, name: '第一小组', leaderUserId: state.leader, members,
  completedTasks: withProgress(state.tasks, state.artifacts).filter(task => task.status === 'COMPLETED').length,
  totalTasks: state.tasks.length, submissionStatus: state.submissions[102] ? 'SUBMITTED' : 'NOT_SUBMITTED',
})
function leaderOnly() {
  if (state.leader !== 1) bad('只有组长可以执行此操作。', 403)
}
function submit(assignment, body, group) {
  if (group) leaderOnly()
  const previous = state.submissions[assignment.id]
  if (previous?.clientRequestId === body.clientRequestId) return previous
  if (previous || Date.parse(assignment.dueAt) <= Date.now()) bad('该作业当前不可提交。', 409)
  const attachments = [
    ...(body.uploadIds ?? []).map(id => state.files[id] ?? bad('附件不存在。')),
    ...(body.artifactIds ?? []).map(id => find(state.artifacts, id).attachment),
  ]
  if (attachments.length > 3 || (!attachments.length && !body.description?.trim())) bad('请填写说明或添加附件。')
  return state.submissions[assignment.id] = { id: newId(), assignmentId: assignment.id, groupId: group ? 1 : null, submitterUserId: 1, artifactIds: body.artifactIds ?? [], attachments, description: body.description, submittedAt: now(), clientRequestId: body.clientRequestId }
}
let fileDatabase
function demoFileStore(mode, access) {
  fileDatabase ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('deep-sleep-study-demo-files', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch(error => {
    fileDatabase = null
    throw error
  })
  return fileDatabase.then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction('files', mode)
    const request = access(transaction.objectStore('files'))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
  })).catch(() => bad('无法访问本地演示附件，请检查浏览器存储或可用空间。', 503))
}
export async function addDemoFile(file) {
  const id = newId()
  const storageId = requestId()
  await demoFileStore('readwrite', store => store.put(file, storageId))
  state.files[id] = { uploadId: id, filename: file.name, mimeType: file.type, fileSize: file.size, storageId }
  try {
    persist()
  } catch {
    delete state.files[id]
    await demoFileStore('readwrite', store => store.delete(storageId)).catch(() => {})
    bad('演示数据无法保存，请检查浏览器可用空间。', 503)
  }
  return id
}
async function respondToFile(path, query) {
  const [, , id, action, draftId] = path.split('/')
  if (query.contextType === 'MATERIAL') {
    const item = find(materials, query.contextId)
    if (!state.joined.includes(item.offeringId) || item.attachments[0].uploadId !== Number(id)) bad('资料不可访问。', 404)
    return sampleDownload(item)
  }
  if (id === 'uploads' && action === 'drafts') {
    const attachment = state.files[draftId]
    const uploaded = file => Number(file?.uploadId) === Number(draftId)
    if (state.questions.some(q => q.attachments?.some(uploaded)) || state.artifacts.some(item => uploaded(item.attachment)) || Object.values(state.submissions).some(item => item.attachments?.some(uploaded))) {
      bad('已提交的演示附件无法移除。', 409)
    }
    if (attachment?.storageId) await demoFileStore('readwrite', store => store.delete(attachment.storageId))
    delete state.files[draftId]
    return null
  }
  const linked = query.contextType === 'QUESTION'
    ? state.questions.find(q => q.id === Number(query.contextId) && state.joined.includes(q.offeringId))?.attachments
    : query.contextType === 'SUBMISSION'
    ? Object.values(state.submissions).find(item => item.id === Number(query.contextId))?.attachments
    : [state.artifacts.find(item => item.id === Number(query.contextId))?.attachment]
  const attachment = state.files[id]
  if (!linked?.some(file => file?.uploadId === Number(id))) bad('无法打开该演示附件。', 404)
  const file = attachment?.storageId && await demoFileStore('readonly', store => store.get(attachment.storageId))
  if (!file) bad('本地已找不到这个演示附件。', 404)
  return { downloadUrl: URL.createObjectURL(file), filename: attachment.filename }
}
function respond(path, method, body, query) {
  const [, area, a, b, c, d, e, f, g] = path.split('/')
  if (area === 'academic') {
    if (a === 'terms') return terms
    if (a === 'my-offerings') return page(courses.filter(course => (!query.termId || course.termId === Number(query.termId)) && state.joined.includes(course.id)).map(course => ({ ...course, pendingAssignmentCount: pending().filter(item => item.offeringId === course.id).length })), query)
    if (a === 'enrollments') {
      if (body.joinCode.toUpperCase() !== 'DEMO2026') bad('演示课程码为 DEMO2026。')
      const alreadyEnrolled = state.joined.includes(7)
      if (!alreadyEnrolled) state.joined.push(7)
      return { alreadyEnrolled, offeringId: 7, termId: 1 }
    }
    if (a === 'my-timetable') {
      const days = weekDays(query.weekStart).map((day, index) => ({
        date: day.date,
        slots: query.termId === '2' || Number(query.termId) === 2 || index > 4 ? [] : [
          { ...(courses[index]), offeringId: courses[index].id, startSection: 1 + (index % 3) * 2, endSection: 2 + (index % 3) * 2, classroom: '教学楼 ' + (201 + index), startTime: ['08:00','10:10','13:30'][index % 3], endTime: ['09:40','11:50','15:10'][index % 3] },
          ...(index === 3 ? [{ ...courses[5], offeringId: 6, startSection: 7, endSection: 8, classroom: '实验楼 302', startTime: '15:30', endTime: '17:10' }] : []),
        ],
      }))
      return { termId: query.termId, weekStart: query.weekStart, days }
    }
    const course = find(courses.filter(item => state.joined.includes(item.id)), b)
    if (!c) return course
    if (c === 'materials') {
      const available = materials.filter(item => item.offeringId === course.id)
      return d ? find(available, d) : page(available.filter(item => item.type === query.type), query)
    }
    if (c === 'faqs') return [{ id: 1, title: '在哪里提交阶段成果？', answer: '进入小组作业的共享空间，选择自己负责的任务后上传成果。' }, { id: 2, title: '评分后在哪里查看评语？', answer: '从首页最近反馈或作业详情进入评分页面。' , }, { id: 3, title: '如何练习错题？', answer: '在课程资料的题库中交卷，点击「重做错题」再次练习。' }]
    if (c === 'questions') {
      if (method === 'POST') {
        const attachments = (body.uploadIds ?? []).map(id => state.files[id] ?? bad('附件不存在。'))
        const question = { ...body, attachments, id: newId(), offeringId: course.id, status: 'PENDING', authorName: '张同学', createdAt: now() }
        state.questions.unshift(question)
        return question
      }
      const questions = state.questions.filter(item => item.offeringId === course.id)
      return d ? find(questions, d) : page(questions.filter(q => !query.status || q.status === query.status), query)
    }
    const courseAssignments = assignments.filter(item => item.offeringId === course.id)
    if (!d) return page(courseAssignments.filter(item => !query.type || item.type === query.type).map(assignmentStatus), query)
    const assignment = find(courseAssignments, d)
    if (!e) return assignmentStatus(assignment)
    if (e === 'my-feedback') return assignment.id === 103 ? feedback : null
    if (e === 'my-submission') return method === 'POST' ? submit(assignment, body, false) : state.submissions[d] ?? null
    if (e === 'my-group') return assignment.type === 'GROUP' ? groupSummary() : null
    if (g === 'leader') {
      leaderOnly()
      const member = members.find(item => item.userId === body.newLeaderUserId)
      if (!member) bad('请选择本组成员。')
      state.leader = member.userId
      return groupSummary()
    }
    if (g === 'tasks') {
      const taskId = path.split('/')[9]
      const field = path.split('/')[10]
      if (method === 'GET') return withProgress(state.tasks, state.artifacts)
      if (method === 'POST') {
        leaderOnly()
        const task = { ...body, id: newId(), status: 'PENDING' }
        state.tasks.push(task)
        return task
      }
      const task = find(state.tasks, taskId)
      if (field === 'assignee') {
        leaderOnly()
        task.assigneeUserId = body.assigneeUserId
      } else {
        bad('任务进度由共享成果自动计算。', 403)
      }
      return task
    }
    if (g === 'artifacts') {
      if (method === 'GET') return page(state.artifacts, query)
      if (method === 'DELETE') {
        if (assignment.groupId !== Number(f)) bad('共享成果不存在。', 404)
        const artifact = find(state.artifacts, path.split('/')[9])
        if (artifact.uploaderUserId !== 1) leaderOnly()
        if (state.submissions[d]?.artifactIds?.includes(artifact.id)) bad('该文件已被正式提交引用。', 409)
        state.artifacts = state.artifacts.filter(item => item.id !== artifact.id)
        return null
      }
      const task = find(state.tasks, body.taskId)
      if (task.assigneeUserId !== 1) bad('只能上传本人负责的任务。', 403)
      if (!state.files[body.uploadId]) bad('请先上传文件。', 400)
      const artifact = { id: newId(), taskId: task.id, uploaderUserId: 1, attachment: state.files[body.uploadId], createdAt: now() }
      state.artifacts.unshift(artifact)
      return artifact
    }
    if (g === 'submission') return method === 'POST' ? submit(assignment, body, true) : state.submissions[d] ?? null
  }
  if (area === 'learning') {
    if (a === 'home') {
      const upcoming = pending().filter(item => item.dueAt.slice(0, 10) >= today() && item.dueAt.slice(0, 10) <= shiftDay(today(), 7))
      return {
        weekStart: query.weekStart,
        days: weekDays(query.weekStart ?? thisWeek()).map(day => ({ ...day, deadlineCount: assignments.filter(item => item.dueAt.startsWith(day.date)).length })),
        counts: { pendingSubmission: pending().length, nearDeadline: upcoming.length, graded: 1, incompleteTodo: remaining() },
        upcomingAssignments: upcoming.map(assignmentStatus), todos: state.todos.slice(0, 10),
        recentFeedback: [{ ...assignments[2], ...feedback }],
      }
    }
    if (a === 'calendar') return weekDays(query.weekStart).map((day, index) => {
      const plans = state.plans.filter(item => item.date === day.date)
      const capacityMinutes = index < 5 ? state.capacity.weekdayMinutes : state.capacity.weekendMinutes
      const plannedMinutes = plans.reduce((sum, item) => sum + item.estimatedMinutes, 0)
      const assignmentDeadlines = assignments.filter(item => item.dueAt.startsWith(day.date)).map(assignmentStatus)
      return { date: day.date, capacityMinutes, plannedMinutes, plans, overCapacity: plannedMinutes > capacityMinutes, assignmentDeadlines }
    })
    if (a === 'plans') {
      const plan = { id: newId(), ...body }
      state.plans.push(plan)
      return plan
    }
    if (a === 'day-capacity') return method === 'PUT' ? state.capacity = body : state.capacity
    if (a === 'todos') {
      if (method === 'POST') {
        const todo = { id: newId(), completed: false, ...body }
        state.todos.unshift(todo)
        return todo
      }
      if (method === 'PATCH') {
        const todo = find(state.todos, b)
        todo.completed = body.completed
        return { todo, incompleteCount: remaining() }
      }
      return { ...page(state.todos, query), incompleteCount: remaining() }
    }
    if (a === 'notebooks') {
      if (!b && method === 'POST') {
        const saved = state.notebooks.find(book => book.offeringId === body.offeringId)
        if (saved) return saved
        const book = { id: newId(), offeringId: body.offeringId, courseName: find(courses, body.offeringId).courseName, notes: [] }
        state.notebooks.unshift(book)
        return book
      }
      if (!b) return page(state.notebooks.map(({ notes, ...book }) => ({ ...book, noteCount: notes.length })), query)
      const book = find(state.notebooks, b)
      if (!d && method === 'POST') {
        const note = { ...body, id: newId(), starred: false, version: 1, updatedAt: now() }
        book.notes.unshift(note)
        return note
      }
      if (!d) return page(book.notes, query)
      const note = find(book.notes, d)
      if (method === 'PUT') {
        if (note.version !== body.version) bad('笔记已更新。', 409)
        Object.assign(note, body, { version: note.version + 1, updatedAt: now() })
      }
      return note
    }
  }
  if (area === 'forum') {
    const categories = [{ id: 1, name: '课程交流' }, { id: 2, name: '技术' }, { id: 3, name: '生活' }]
    if (a === 'categories') return categories
    const posts = state.posts ??= [{ id: 1, authorUserId: 1, title: 'Web 课设展示准备', content: '建议提前准备演示用的学生和教师账号，以及典型业务数据。', categoryId: 1, categoryName: '课程交流', createdAt: now() }]
    if (method === 'POST') {
      const category = find(categories, body.categoryId)
      const item = { ...body, id: newId(), categoryName: category.name, authorUserId: 1, createdAt: now() }
      posts.unshift(item)
      return item
    }
    return b ? find(posts, b) : page(posts.filter(item => !query.categoryId || item.categoryId === Number(query.categoryId)), query)
  }
  if (area === 'search') {
    const results = [
      ...courses.filter(course => state.joined.includes(course.id)).map(course => ({ type: 'COURSE', id: course.id, title: course.courseName, offeringId: course.id })),
      ...assignments.map(item => ({ type: 'ASSIGNMENT', id: item.id, title: item.title, offeringId: item.offeringId, assignmentId: item.id })),
    ]
    return page(results.filter(item => (!query.type || query.type === item.type) && item.title.toLowerCase().includes(query.q.toLowerCase())), query)
  }
  if (area === 'notifications') {
    if (a === 'unread-count') return { unreadCount: state.notices.filter(item => !item.readAt).length }
    if (a === 'read-all') { state.notices.forEach(item => { item.readAt ||= now() }); return { unreadCount: 0 } }
    if (b === 'read') { const item = find(state.notices, a); item.readAt ||= now(); return item }
    return page(state.notices.filter(item => !query.unreadOnly || !item.readAt), query)
  }
  if (area === 'ai') {
    if (a === 'quick-prompts') return ['帮我拆解课设任务', '解释 Vue 的组件通信', '整理本周的复习计划']
    if (!b && method === 'POST') {
      const chat = { id: newId(), title: '新对话', createdAt: now(), updatedAt: now(), messages: [] }
      state.chats.unshift(chat)
      return chat
    }
    if (!b) return cursor(state.chats, query)
    const chat = find(state.chats, b)
    if (method === 'GET') return cursor(chat.messages, query, true)
    const previous = chat.messages.find(item => item.clientRequestId === body.clientRequestId)
    if (previous) return previous
    if (!chat.messages.length) chat.title = body.content.slice(0, 26)
    chat.updatedAt = now()
    const message = { id: newId(), clientRequestId: body.clientRequestId, question: body.content, status: 'COMPLETED', answer: '这是用于界面验收的示例回复。\n\n1. 写下这项学习任务的交付物。\n2. 把任务拆成几个可以独立验证的步骤。\n3. 在一周计划内安排完成和检查时间。' }
    chat.messages.unshift(message)
    return message
  }
  bad('这个操作在演示模式下不可用。', 404)
}

export async function demo(path, { method = 'GET', body, query = {} } = {}) {
  const result = path.startsWith('/files/') ? await respondToFile(path, query) : respond(path, method, body, query)
  if (method !== 'GET') persist()
  return structuredClone(result)
}
