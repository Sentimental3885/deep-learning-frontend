import { get } from './api'
import { rows } from './shared'

// Selectors must include entries beyond the first page.
export async function options(path, query = {}) {
  const result = []
  for (let page = 1; ; page++) {
    const response = await get(path, { ...query, page, size: 100 })
    const items = rows(response)
    result.push(...items)
    if (!items.length || response.total == null || result.length >= response.total) return result
  }
}

export function validateAccount(input, classes) {
  const { role, name, stid, clazzId, temporaryPassword } = input
  if (typeof stid !== 'string' || !stid || stid.trim() !== stid || stid.length > 64) return '学工号须为 1–64 位字符串，首尾不能有空格'
  if (typeof name !== 'string' || !name.trim() || name.length > 64) return '请填写 1–64 个字符的姓名'
  if (![2, 3].includes(role)) return '角色须为 2（教师）或 3（学生）'
  if (role === 3 && !classes.some(item => item.id === clazzId)) return '学生须选择本校班级'
  if (role === 2 && clazzId != null) return '教师的班级应为空'
  return passwordError(temporaryPassword)
}

export function passwordError(value) {
  if (typeof value !== 'string' || value.length < 12 || new TextEncoder().encode(value).length > 72) {
    return '临时密码至少 12 个字符，UTF-8 编码不超过 72 字节'
  }
  return ''
}
