import { workspaces } from './roles'

export const quickLoginEnabled = import.meta.env.VITE_ENABLE_QUICK_LOGIN === 'true'

function loadDemoAccounts() {
  let credentials
  try {
    credentials = JSON.parse(import.meta.env.VITE_QUICK_LOGIN_ACCOUNTS || '{}')
  } catch {
    // Malformed configuration leaves all four roles unavailable.
    credentials = {}
  }

  return [
    { key: 'student', role: 3 },
    { key: 'teacher', role: 2 },
    { key: 'schoolAdmin', role: 1 },
    { key: 'superAdmin', role: 0 },
  ].map(({ key, role }) => {
    const entry = credentials?.[key]
    const schoolId = Number.isSafeInteger(entry?.schoolId) && entry.schoolId > 0 ? entry.schoolId : null
    const stid = typeof entry?.stid === 'string' ? entry.stid.trim() : ''
    const password = typeof entry?.password === 'string' ? entry.password : ''
    const { title, label } = workspaces[role]
    return { role, title, label, schoolId, stid, password, configured: Boolean(schoolId && stid && password) }
  })
}

export const demoAccounts = quickLoginEnabled ? loadDemoAccounts() : []
