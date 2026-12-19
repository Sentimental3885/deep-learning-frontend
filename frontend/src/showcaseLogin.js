export async function openShowcase(payload, fragment) {
  if (!globalThis.crypto?.subtle) throw new Error('请通过 HTTPS 打开演示链接。')
  if (!/^[a-f0-9]{64}$/.test(fragment)) throw new Error('演示链接不完整。')
  const raw = Uint8Array.from(fragment.match(/../g), hex => parseInt(hex, 16))
  const bytes = Uint8Array.from(atob(payload), char => char.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  try {
    const result = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12))
    return JSON.parse(new TextDecoder().decode(result))
  } catch {
    throw new Error('演示链接已失效，请使用本次部署对应的链接。')
  }
}

export async function loginShowcase(api, accounts, role) {
  const account = accounts[role]
  if (!account) throw new Error('未配置该演示账号。')
  const { schoolId, stid, password } = account
  const login = await api('/auth/login', { method: 'POST', public: true, body: { schoolId, stid, password } })
  const user = login?.user
  if (user?.role !== role || user.schoolId !== schoolId || user.stid !== stid || !login.accessToken || !login.refreshToken) {
    throw new Error('登录结果与演示账号不符，请检查账号配置。')
  }
  if (user.mustChangePassword) throw new Error('请先由账号维护者完成首次改密。')
  return login
}
