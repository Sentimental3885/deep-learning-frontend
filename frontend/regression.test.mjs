import test from 'node:test'
import assert from 'node:assert/strict'
import { redirectFor, workspaces } from './src/roles.js'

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
