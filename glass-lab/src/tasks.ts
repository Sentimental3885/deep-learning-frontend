import { Braces, ChartPie, FileText, Network, PanelsTopLeft } from 'lucide-react'

// 对应学生端 demo.js 的五份作业，避免导入会写入主站存储的演示服务。
export const tasks = [
  { id: '101', title: '项目需求文档', course: 'Web 技术', icon: FileText, color: 'blue',
    day: '今天', time: '23:59', brief: '梳理课程平台的用户角色、核心功能和页面流程，整理为一份需求文档。' },
  { id: '102', title: '小组项目 · 学生端原型', course: 'Web 技术', icon: PanelsTopLeft, color: 'purple',
    day: '明天', time: '20:00', brief: '和组员确认分工，绘制学生端页面原型。汇总页面图和交互说明后交给组长。' },
  { id: '104', title: '链表操作练习', course: '数据结构', icon: Network, color: 'green',
    day: '后天', time: '21:00', brief: '完成单链表的插入、删除与反转，补充空链表和单节点的测试用例。' },
  { id: '105', title: '条件概率练习', course: '概率与统计', icon: ChartPie, color: 'orange',
    day: '4 天后', time: '18:00', brief: '列出样本空间，写明条件概率的计算过程，并解释事件是否相互独立。' },
  { id: '103', title: 'HTML 页面练习', course: 'Web 技术', icon: Braces, color: 'blue',
    day: '前天', time: '23:59', brief: '使用语义化标签完成课程介绍页，检查表单标签关联和键盘访问顺序。' },
]
export type Task = typeof tasks[number]

export const courses = [...new Set(tasks.map(t => t.course))]
export const options = ['全部课程', ...courses].map(label => ({ label, value: label }))
export const views = [
  { value: 'all', label: '全部' },
  { value: 'todo', label: '待完成' },
  { value: 'done', label: '已完成' },
] as const
export type View = typeof views[number]['value']

