export const workspaces = [
  { path: '/super-admin', title: '超级管理员', label: '学校管理' },
  { path: '/admin', title: '学校管理员', label: '教务管理' },
  { path: '/teacher', title: '教师', label: '教学工作台' },
  { path: '/', title: '学生', label: '学习乐园' },
]

export function redirectFor(to, user) {
  if (to.meta.public) return
  const login = to.path === '/login'
  const password = to.path === '/password'
  const workspace = workspaces[user?.role]
  if (!workspace) {
    if (!login) return { path: '/login', query: { next: to.fullPath } }
    return
  }
  if (user.mustChangePassword) {
    if (!password) return { path: '/password', query: { next: login ? to.query.next : to.fullPath } }
    return
  }
  if (password && to.query.edit === '1') return
  if (login || password || (to.meta.role ?? 3) !== user.role) return workspace.path
}
