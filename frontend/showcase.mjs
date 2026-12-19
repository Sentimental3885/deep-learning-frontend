import { randomBytes, webcrypto } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const roles = ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT']

function readAccounts(env) {
  return roles.map(role => {
    let account
    try { account = JSON.parse(env['SHOWCASE_' + role]) } catch { /* Avoid logging credentials. */ }
    if (!Number.isSafeInteger(account?.schoolId) || account.schoolId < 1 ||
        !['stid', 'password', 'label'].every(field => typeof account[field] === 'string' && account[field].trim())) {
      throw new Error('请检查 SHOWCASE_' + role + ' 的学校编号、学工号、密码和显示名称。')
    }
    const { schoolId, stid, password, label } = account
    return { schoolId, stid, password, label }
  })
}

// The private URL fragment stays outside dist and never goes to the HTTP server.
export async function buildShowcase(env, linkPath = '.env.showcase-link.local') {
  const accounts = readAccounts(env)
  const rawKey = randomBytes(32)
  const iv = randomBytes(12)
  const key = await webcrypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt'])
  const encrypted = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, Buffer.from(JSON.stringify(accounts)))
  const payload = Buffer.concat([iv, Buffer.from(encrypted)]).toString('base64')
  const link = '/#/login?showcase=' + rawKey.toString('hex')
  return {
    name: 'course-showcase',
    config: () => ({ define: { 'import.meta.env.SHOWCASE_PAYLOAD': JSON.stringify(payload) } }),
    writeBundle() {
      writeFileSync(linkPath, 'SHOWCASE_LINK=' + link + '\n', { mode: 0o600 })
    },
  }
}

export function showcasePlugin(env) {
  const url = new URL('/api/auth/login', env.SHOWCASE_ORIGIN)
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('联调后端须使用 HTTPS 或本机地址。')
  }
  const accounts = readAccounts(env)
  function install(server) {
    server.middlewares.use('/api/auth/showcase', async (req, res) => {
      function reply(status, msg, data = null) {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify({ code: status === 200 ? 0 : status, msg, data }))
      }
      const host = req.headers.host
      if (!['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          !['http://' + host, 'https://' + host].includes(req.headers.origin)) {
        return reply(403, '请从演示电脑的本机地址访问。')
      }
      if (req.method !== 'POST' || !/^\/[0-3]$/.test(req.url)) return reply(400, '无效的演示身份。')
      const role = Number(req.url.slice(1))
      const { schoolId, stid, password } = accounts[role]
      try {
        const response = await fetch(url, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schoolId, stid, password }),
        })
        const { code, data } = await response.json()
        if (code === 42900 || response.status === 429) return reply(429, '登录过于频繁，请稍后重试。')
        if (!response.ok || code !== 0) return reply(502, '演示登录失败，请检查账号配置或稍后重试。')
        const { user, accessToken, refreshToken, tokenType, expiresIn, refreshExpiresIn } = data
        if (user?.role !== role || user.schoolId !== schoolId || user.stid !== stid || !accessToken || !refreshToken) {
          return reply(502, '返回的账号与演示身份不符，请检查配置。')
        }
        if (user.mustChangePassword) return reply(409, '请先由账号维护者完成首次改密。')
        reply(200, 'ok', { user, accessToken, refreshToken, tokenType, expiresIn, refreshExpiresIn })
      } catch {
        reply(502, '联调服务暂时不可用，请稍后重试。')
      }
    })
  }
  return {
    name: 'local-showcase',
    config: () => ({ define: { 'import.meta.env.SHOWCASE_LABELS': JSON.stringify(accounts.map(a => a.label)) } }),
    configureServer: install,
    configurePreviewServer: install,
  }
}
