import test from 'node:test'
import assert from 'node:assert/strict'
import { redirectFor, workspaces } from './src/roles.js'
import { buildShowcase, showcasePlugin } from './showcase.mjs'
import { loginShowcase, openShowcase } from './src/showcaseLogin.js'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const route = (path, role, query = {}) => ({ path, fullPath: path, meta: { role }, query })

test('四角色仅能进入对应工作区，论坛只对学生开放', () => {
  const paths = ['/super-admin', '/admin', '/teacher', '/']
  assert.deepEqual(workspaces.map(item => item.path), paths)
  for (const [role, home] of paths.entries()) {
    for (const [target, path] of paths.entries()) {
      assert.equal(redirectFor(route(path, target), { role }), target === role ? undefined : home)
    }
    assert.equal(redirectFor(route('/forum'), { role }), role === 3 ? undefined : home)
    assert.equal(redirectFor(route('/login'), { role }), home)
    assert.equal(redirectFor(route('/password', undefined, { edit:'1' }), { role }), undefined)
  }
})

test('未登录和强制改密时保留帖子深链接', () => {
  const next = '/forum?post=7'
  const target = { ...route('/forum'), fullPath: next }
  assert.deepEqual(redirectFor(target), { path:'/login', query:{ next } })
  const user = { role:3, mustChangePassword:true }
  for (const to of [target, route('/login', undefined, { next })]) {
    assert.deepEqual(redirectFor(to, user), { path:'/password', query:{ next } })
  }
  assert.equal(redirectFor(route('/password'), user), undefined)
})

function showcaseFixtures() {
  const env = { SHOWCASE_ORIGIN: 'https://test.example' }
  const accounts = ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT'].map((key, role) => {
    const account = { schoolId: 1, stid: 'test-' + role, password: 'fixture-' + role, label: workspaces[role].title }
    env['SHOWCASE_' + key] = JSON.stringify(account)
    return account
  })
  return { env, accounts }
}

test('部署版按角色调用正常登录，构建产物不包含明文密码或链接密钥', async () => {
  const { env, accounts } = showcaseFixtures()
  const dir = mkdtempSync(join(tmpdir(), 'course-login-'))
  const linkPath = join(dir, '.env.showcase-link.local')
  const plugin = await buildShowcase(env, linkPath)
  const payload = JSON.parse(plugin.config().define['import.meta.env.SHOWCASE_PAYLOAD'])
  let key
  try {
    plugin.writeBundle()
    key = readFileSync(linkPath, 'utf8').trim().split('=').at(-1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  assert.ok(!payload.includes(key) && !payload.includes('fixture-'))
  await assert.rejects(openShowcase(payload, '0'.repeat(64)), /失效/)
  const decoded = await openShowcase(payload, key)
  for (const [role, { schoolId, stid, password }] of accounts.entries()) {
    const api = async (path, options) => {
      assert.equal(path, '/auth/login')
      assert.deepEqual(options, { method:'POST', public:true, body:{ schoolId, stid, password } })
      return { user:{ schoolId, stid, role }, accessToken:'access', refreshToken:'refresh' }
    }
    assert.equal((await loginShowcase(api, decoded, role)).user.role, role)
  }
  await assert.rejects(loginShowcase(async () => ({ user:{ role:1 } }), decoded, 0), /不符/)
})

test('开发代理仅允许本机同源请求，并按选定角色校验后端身份', async t => {
  const { env, accounts } = showcaseFixtures()
  const plugin = showcasePlugin(env)
  assert.deepEqual(JSON.parse(plugin.config().define['import.meta.env.SHOWCASE_LABELS']), workspaces.map(w => w.title))
  let handle
  plugin.configureServer({ middlewares: { use(path, handler) { handle = handler } } })
  const host = '127.0.0.1:3000'
  async function login(role, origin = 'http://' + host, remoteAddress = '127.0.0.1') {
    const req = { method:'POST', url:'/' + role, headers:{ host, origin }, socket:{ remoteAddress } }
    let status, body
    await handle(req, { writeHead(value) { status = value }, end(value) { body = JSON.parse(value) } })
    return { status, data:body.data }
  }
  const backend = t.mock.method(globalThis, 'fetch', async (url, request) => {
    const { schoolId, stid, password } = JSON.parse(request.body)
    const role = accounts.findIndex(a => a.stid === stid && a.password === password)
    return Response.json({ code:0, data:{ user:{ schoolId, stid, role }, accessToken:'access', refreshToken:'refresh' } })
  })
  assert.equal((await login(0, 'https://other.example')).status, 403)
  assert.equal((await login(0, undefined, '192.0.2.1')).status, 403)
  assert.equal((await login(4)).status, 400)
  assert.equal(backend.mock.callCount(), 0)
  for (const role of accounts.keys()) {
    const result = await login(role)
    assert.equal(result.status, 200)
    assert.equal(result.data.user.role, role)
    assert.ok(!JSON.stringify(result.data).includes('fixture-'))
  }
  backend.mock.mockImplementation(async () => Response.json({
    code:0, data:{ user:{ schoolId:1, stid:'test-0', role:3 }, accessToken:'access', refreshToken:'refresh' },
  }))
  assert.deepEqual(await login(0), { status:502, data:null })
})

const origin = process.env.M3_ORIGIN
test('部署后的主站、论坛、API 和文件代理', { skip: !origin }, async () => {
  const request = path => fetch(new URL(path, origin), { signal:AbortSignal.timeout(15000) })
  for (const path of ['/', '/deepblog/index.html']) {
    const response = await request(path)
    assert.equal(response.status, 200)
    const html = await response.text()
    const src = html.match(/<script[^>]+src="([^"]+)"/)?.[1]
    assert.ok(src, path)
    const entry = new URL(src, response.url)
    assert.equal(entry.origin, new URL(origin).origin)
    assert.ok(entry.pathname.startsWith(path === '/' ? '/assets/' : '/deepblog/assets/'))
    const script = await request(entry)
    assert.equal(script.status, 200)
    assert.match(script.headers.get('content-type'), /javascript/)
  }
  const result = await (await request('/api/auth/schools')).json()
  assert.equal(result.code, 0)
  assert.ok(Array.isArray(result.data))
  assert.equal((await request('/_files/unsigned')).status, 403)
})
