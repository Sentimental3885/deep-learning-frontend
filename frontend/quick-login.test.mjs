import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import vue from '@vitejs/plugin-vue'
import { createServer } from 'vite'

const roles = [
  { key: 'student', title: '学生', role: 3, path: '/' },
  { key: 'teacher', title: '教师', role: 2, path: '/teacher' },
  { key: 'schoolAdmin', title: '学校管理员', role: 1, path: '/admin' },
  { key: 'superAdmin', title: '超级管理员', role: 0, path: '/super-admin' },
]
const credentials = Object.fromEntries(roles.map(({ key }, index) => [
  key, { schoolId: index + 10, stid: `test-${key}`, password: 'fixture-password' },
]))
const manualCredentials = { schoolId: 7, stid: 'manual-stid', password: 'manual-password' }
const remembered = 'remembered-stid'
const rememberKey = 'deep-learning-stid'
const sessionKey = 'deep-sleep-student'
const regionName = '演示账号快捷登录'
const ok = data => ({ code: 0, data })
const denied = { code: 40101, msg: 'invalid login' }
const accountFor = (role, login, mustChangePassword = false) => ({
  accessToken: `access-${role}`,
  refreshToken: `refresh-${role}`,
  tokenType: 'Bearer',
  expiresIn: 900,
  refreshExpiresIn: 3600,
  user: { userId: 100 + role, role, schoolId: login.schoolId, stid: login.stid, mustChangePassword },
})

let browser
let enabledOrigin
const servers = []
async function serve({ enabled, demo = false, accounts = credentials } = {}) {
  const server = await createServer({
    configFile: false,
    envFile: false,
    plugins: [vue()],
    define: {
      'import.meta.env.VITE_ENABLE_QUICK_LOGIN': enabled === undefined ? 'undefined' : JSON.stringify(String(enabled)),
      'import.meta.env.VITE_ENABLE_DEMO': JSON.stringify(String(demo)),
      'import.meta.env.VITE_QUICK_LOGIN_ACCOUNTS': JSON.stringify(JSON.stringify(accounts)),
    },
    server: { host: '127.0.0.1', port: 0, hmr: false },
  })
  servers.push(server)
  await server.listen()
  return `http://127.0.0.1:${server.httpServer.address().port}/`
}

before(async () => {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  enabledOrigin = await serve({ enabled: true })
})
after(async () => {
  await browser?.close()
  await Promise.all(servers.map(server => server.close()))
})

async function openLogin(t, {
  origin = enabledOrigin, path = '/login', reply = () => denied,
  reducedMotion = 'reduce', viewport,
} = {}) {
  const page = await browser.newPage({ reducedMotion, viewport })
  page.setDefaultTimeout(10_000)
  t.after(() => page.close())
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: rememberKey, value: remembered })
  const requests = { login: [], profile: [], changePassword: [] }
  let account
  await page.route('**/api/**', async route => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const authorization = request.headers()['authorization']
    if (pathname === '/api/admin/dashboard/overview') return route.fulfill({ json: ok({
      collectedAtMs: Date.now(), schoolCount: 1, userCount: 42, courseCount: 2, offeringCount: 3,
      assignmentCount: 0, submissionCount: 0, storageBytes: 1024,
    }) })
    if (pathname.startsWith('/api/admin/dashboard/')) {
      const fixtures = {
        trends: { points: [{ date:'2026-12-20', submissions:3, newUsers:1, publishedAssignments:1, aiTurns:0 }] },
        distributions: { userRoles:[{ metric:'STUDENT', count:42 }], accountStatuses:[], assignmentTypes:[], submissionTypes:[], gradingStatuses:[] },
        resources: { storageBytes:1024, assetCount:1, fileTypes:[], aiStatuses:[] },
        schools: { schools:{ items:[], total:0, page:1, size:10 } },
        runtime: { mysql:{ status:'UP' }, redis:{ status:'UP' } },
      }
      return route.fulfill({ json:ok(fixtures[pathname.split('/').pop()]) })
    }
    if (pathname === '/api/auth/schools') {
      return route.fulfill({ json: ok([{ id: manualCredentials.schoolId, schoolName: '回归测试学校' }]) })
    }
    if (pathname === '/api/auth/login') {
      const body = request.postDataJSON()
      requests.login.push({ method: request.method(), body, authorization })
      const result = await reply(body, requests.login.length)
      if (result.code === 0) account = result.data
      return route.fulfill({ status: result.code === 0 ? 200 : 401, json: result })
    }
    if (pathname === '/api/auth/me') {
      requests.profile.push(authorization)
      return route.fulfill({ json: ok(account.user) })
    }
    if (pathname === '/api/auth/change-password') {
      requests.changePassword.push({ method: request.method(), body: request.postDataJSON(), authorization })
      return route.fulfill({ json: ok(null) })
    }
    return route.fulfill({ json: ok({ items: [], total: 0 }) })
  })
  await page.goto(`${origin}#${path}`)
  const submit = page.getByRole('button', { name: '登录', exact: true })
  await submit.waitFor()
  await page.getByRole('combobox').getByText('回归测试学校').waitFor()
  const region = page.getByRole('region', { name: regionName })
  return { page, requests, region, submit }
}

const readSession = page => page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), sessionKey)
const readRemembered = page => page.evaluate(key => localStorage.getItem(key), rememberKey)
const roleButton = (region, title) => region.getByRole('button', { name: new RegExp(`^${title}( |$)`) })
const nextTarget = page => new URL(new URL(page.url()).hash.slice(1), enabledOrigin).searchParams.get('next')

for (const { key, title, role, path } of roles) {
  test(`${title}快捷登录：提交配置凭据，使用服务端身份和 Token`, async t => {
    const expected = accountFor(role, credentials[key])
    const { page, requests, region } = await openLogin(t, {
      // Staff must still pass the existing guard for a student-only deep link.
      path: role === 3 ? '/login' : '/login?next=/forum',
      reply: () => ok(expected),
    })
    assert.equal(await page.getByRole('button', { name: '进入学生端演示' }).count(), 0)
    const profile = page.waitForResponse('**/api/auth/me')
    await roleButton(region, title).click()
    await page.waitForURL(`${enabledOrigin}#${path}`)
    await profile
    assert.deepEqual(requests.login, [{ method: 'POST', body: credentials[key], authorization: undefined }])
    assert.deepEqual(requests.profile, [`Bearer ${expected.accessToken}`])
    assert.deepEqual(await readSession(page), expected)
    assert.equal(await readRemembered(page), remembered)
  })
}

test('以服务端角色为准，并保留允许访问的深链接', async t => {
  const expected = accountFor(3, credentials.superAdmin)
  const { page, region } = await openLogin(t, { path: '/login?next=/forum?post=7', reply: () => ok(expected) })
  await roleButton(region, '超级管理员').click()
  await page.waitForURL(`${enabledOrigin}#/forum?post=7`)
  assert.deepEqual(await readSession(page), expected)
})

test('快速登录失败时提示、恢复按钮，缺少 Token 时也不创建会话', async t => {
  const expected = accountFor(2, credentials.teacher)
  const { page, region, requests } = await openLogin(t, {
    reply: (_, attempt) => attempt === 1 ? denied : ok(attempt === 2 ? { user: expected.user } : expected),
  })
  const teacher = roleButton(region, '教师')
  await teacher.click()
  await region.getByRole('alert').getByText('学校、学工号或密码有误。').waitFor()
  assert.equal(await readSession(page), null)
  assert.equal(await readRemembered(page), remembered)
  assert.equal(await teacher.isEnabled(), true)
  await teacher.click()
  await region.getByRole('alert').getByText('登录响应缺少令牌，请重试。').waitFor()
  assert.equal(await readSession(page), null)
  await teacher.click()
  await page.waitForURL(`${enabledOrigin}#/teacher`)
  assert.equal(requests.login.length, 3)
  assert.deepEqual(await readSession(page), expected)
})

test('快捷与普通登录共用请求锁，只有选中按钮显示加载，并复用登录成功动画', async t => {
  const expected = accountFor(1, credentials.schoolAdmin)
  let respond
  const response = new Promise(resolve => { respond = resolve })
  const { page, requests, region, submit } = await openLogin(t, {
    reducedMotion: 'no-preference',
    reply: () => response,
  })
  await page.locator('#password').fill(manualCredentials.password)
  await roleButton(region, '学校管理员').click()
  await region.getByRole('status').getByText('正在登录…').waitFor()
  assert.equal(await region.locator('button[aria-busy=true]').count(), 1)
  assert.equal(await region.locator('button:disabled').count(), 4)
  assert.equal(await submit.isDisabled(), true)
  // Dispatch directly to cover events that arrive before the disabled UI can prevent them.
  await roleButton(region, '学校管理员').dispatchEvent('click')
  await roleButton(region, '学生').dispatchEvent('click')
  await page.locator('form').dispatchEvent('submit')
  respond(ok(expected))
  await page.locator('.poster svg.success').waitFor()
  await page.waitForURL(`${enabledOrigin}#/admin`)
  assert.deepEqual(requests.login.map(item => item.body), [credentials.schoolAdmin])
})

test('快捷登录强制改密，隐藏入口并保留原目标，改密后清除会话', async t => {
  const expected = accountFor(3, credentials.student, true)
  const next = '/forum?post=7'
  const { page, requests, region } = await openLogin(t, {
    path: `/login?next=${encodeURIComponent(next)}`,
    reply: () => ok(expected),
  })
  await roleButton(region, '学生').click()
  await page.getByRole('heading', { name: '修改密码' }).waitFor()
  assert.equal(nextTarget(page), next)
  assert.equal(await region.count(), 0)
  assert.deepEqual(await readSession(page), expected)
  const newPassword = 'new-fixture-password'
  await page.locator('#password').fill(credentials.student.password)
  await page.locator('#new-password').fill(newPassword)
  await page.locator('#confirm-password').fill(newPassword)
  await page.getByRole('button', { name: '保存并重新登录' }).click()
  await page.getByText('密码已更新，请使用新密码登录。').waitFor()
  assert.deepEqual(requests.changePassword, [{
    method: 'POST',
    body: { currentPassword: credentials.student.password, newPassword },
    authorization: `Bearer ${expected.accessToken}`,
  }])
  assert.equal(nextTarget(page), next)
  assert.equal(await readSession(page), null)
  assert.equal(await readRemembered(page), remembered)
  await region.waitFor()
})

test('未设置快捷登录开关时隐藏快捷区，现有 Mock 入口独立可用', async t => {
  const origin = await serve({ demo: true })
  const { page, requests, region } = await openLogin(t, { origin })
  assert.equal(await region.count(), 0)
  await page.getByRole('button', { name: '进入学生端演示' }).click()
  await page.waitForURL(`${origin}#/`)
  assert.equal((await readSession(page)).demo, true)
  assert.equal(requests.login.length, 0)
})

test('开启但无账号时显示四个禁用占位；桌面和手机均保持 2×2', async t => {
  const origin = await serve({ enabled: true, demo: true, accounts: {} })
  const { page, requests, region } = await openLogin(t, { origin, viewport: { width: 1440, height: 900 } })
  assert.equal(await region.locator('button:disabled').count(), 4)
  assert.equal(await region.getByText('待配置', { exact: true }).count(), 4)
  assert.equal(await page.getByRole('button', { name: '进入学生端演示' }).isVisible(), true)
  for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 640 }]) {
    await page.setViewportSize(viewport)
    assert.equal(await page.locator('.poster').isVisible(), true)
    const [a, b, c, d] = await Promise.all(roles.map(({ title }) => roleButton(region, title).boundingBox()))
    assert.equal(a.y, b.y)
    assert.equal(c.y, d.y)
    assert.equal(a.x, c.x)
    assert.equal(b.x, d.x)
    assert.ok(a.x >= 0 && b.x + b.width <= viewport.width && c.y > a.y)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width)
  }
  await roleButton(region, '学生').dispatchEvent('click')
  assert.equal(requests.login.length, 0)
  assert.equal(await readSession(page), null)
})

test('普通表单登录仍可单独校验、提交、记住学工号', async t => {
  const origin = await serve({ enabled: false })
  const expected = accountFor(3, manualCredentials)
  const { page, requests, region, submit } = await openLogin(t, {
    origin,
    reply: (_, attempt) => attempt === 1 ? denied : ok(expected),
  })
  assert.equal(await region.count(), 0)
  const stid = page.getByLabel('学工号', { exact: true })
  assert.equal(await stid.inputValue(), remembered)
  await stid.fill(` ${manualCredentials.stid} `)
  await page.locator('#password').fill(manualCredentials.password)
  await submit.click()
  await page.locator('form').getByRole('alert').getByText('学校、学工号或密码有误。').waitFor()
  assert.equal(await readSession(page), null)
  assert.equal(await readRemembered(page), remembered)
  await submit.click()
  await page.waitForURL(`${origin}#/`)
  assert.deepEqual(requests.login, Array.from({ length: 2 }, () => ({
    method: 'POST', body: manualCredentials, authorization: undefined,
  })))
  assert.equal(await readRemembered(page), manualCredentials.stid)
  assert.deepEqual(await readSession(page), expected)
})

test('访客浏览项目流程和团队后可返回登录', async t => {
  const { page, submit } = await openLogin(t)
  await page.locator('footer a[href="#/about"]').click()
  await page.locator('.paper').waitFor()
  assert.ok(await page.locator('.paper').isVisible())
  for (const stamp of ['已发布','已提交','已评分','已开课']) {
    await page.locator('button.next').click()
    assert.equal(await page.locator('.paper strong').textContent(), stamp)
  }
  await page.locator('.day-night').click()
  await page.setViewportSize({ width: 360, height: 780 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.locator('header a[href="#/team"]').click()
  await page.locator('.members article').first().waitFor()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.ok(await page.locator('.members article').count() > 0)
  await page.locator('.enter').click()
  await submit.waitFor()
})

test('学习中心二级导航支持桌面键盘收起和手机侧栏跳转', async t => {
  const { page } = await openLogin(t, { origin: await serve({demo:true}), viewport:{width:1440,height:900} })
  await page.getByText('进入学生端演示').click()
  const toggle = page.getByRole('button', { name: '个人学习中心子菜单' })
  await toggle.click()
  assert.equal(await page.locator('#learning-links a:visible').count(), 4)
  await page.keyboard.press('Escape')
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  await page.setViewportSize({width:375,height:800})
  await page.getByRole('button', {name:'导航菜单'}).click()
  await toggle.click()
  await page.locator('#learning-links').getByText('个人笔记').click()
  await page.waitForURL('**/#/learning/notebooks')
})

test('公开找回密码展示统一受理消息，锁定身份并保留验证码前导零', async t => {
  const { page } = await openLogin(t, { viewport:{width:360,height:780} })
  const calls = []
  await page.route(/\/api\/auth\/(forgot-password\/code|reset-password)$/, route => {
    const req = route.request()
    calls.push([req.headers().authorization, req.method(), req.postDataJSON()])
    return route.fulfill({ json:{ ...ok(null), msg:'如信息匹配，验证码将发送至绑定邮箱。' } })
  })
  await page.getByText('忘记密码？').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('已绑定邮箱').fill('Student@Example.org')
  await dialog.getByText('发送验证码').click()
  await dialog.getByText(/如信息匹配/).waitFor()
  assert.ok(await dialog.getByText(/秒后重新发送/).isDisabled())
  await dialog.getByLabel('邮箱验证码').fill('012345')
  await dialog.getByLabel('新密码',{exact:true}).fill('new-password-123')
  await dialog.getByLabel('确认新密码').fill('different')
  await dialog.getByText('重置密码',{exact:true}).click()
  await dialog.getByText(/两次输入/).waitFor()
  assert.equal(calls.length, 1)
  await dialog.getByLabel('确认新密码').fill('new-password-123')
  await dialog.getByText('重置密码',{exact:true}).click()
  await page.getByText(/密码已更新/).waitFor()
  assert.equal(await readSession(page), null)
  const identity = { schoolId:7, stid:remembered, email:'student@example.org' }
  assert.deepEqual(calls, [
    [undefined,'POST',identity],
    [undefined,'POST',{...identity,code:'012345',newPassword:'new-password-123'}],
  ])
})

for (const {key,title,role} of roles) {
  test(title + '绑定后保持登录，换绑可重试新验证码并退出', async t => {
    const account = accountFor(role, credentials[key])
    const {page,region} = await openLogin(t, { reply:() => ok(account) })
    let bound = false
    const calls = []
    await page.route('**/api/system/me/security', route => route.fulfill({
      json:ok({emailBound:bound, maskedEmail:bound ? 'a***@example.org' : null}),
    }))
    await page.route(/\/api\/auth\/email(\/.*)?$/, route => {
      const req = route.request()
      const path = new URL(req.url()).pathname.slice('/api/auth/email'.length)
      const body = req.postDataJSON()
      calls.push([path,req.method(),body,req.headers().authorization])
      if (path === '/bind') bound = true
      if (body.code === '000000') return route.fulfill({status:400,json:{code:40020}})
      return route.fulfill({json:ok(null)})
    })
    await roleButton(region,title).click()
    await page.locator('.avatar').first().click()
    const button = name => page.getByRole('button',{name, exact:true}).last().click()
    const fill = (label,value) => page.getByLabel(label,{exact:true}).fill(value)
    const currentPassword = 'fixture-password'
    const email = 'a@example.org'
    await button('绑定邮箱')
    await fill('当前密码',currentPassword)
    await fill('邮箱地址',email)
    await button('发送验证码')
    await fill('邮箱验证码','001234')
    await button('确认绑定')
    await page.getByText('a***@example.org',{exact:true}).waitFor()
    assert.equal((await readSession(page)).user.emailBound,true)
    await button('换绑邮箱')
    await fill('当前密码',currentPassword)
    await button('发送验证码')
    await fill('原邮箱验证码','002345')
    await fill('新邮箱','b@example.org')
    await button('验证并发送至新邮箱')
    await fill('新邮箱验证码','000000')
    await button('确认换绑')
    await page.getByText(/验证码错误/).waitFor()
    await fill('新邮箱验证码','003456')
    await button('确认换绑')
    await page.getByText(/邮箱已换绑/).waitFor()
    assert.equal(await readSession(page),null)
    assert.deepEqual(calls, [
      ['/bind/code','POST',{currentPassword,email}],
      ['/bind','POST',{email,code:'001234'}],
      ['/change/old-code','POST',{currentPassword}],
      ['/change/new-code','POST',{oldCode:'002345',email:'b@example.org'}],
      ['','PUT',{email:'b@example.org',code:'000000'}],
      ['','PUT',{email:'b@example.org',code:'003456'}],
    ].map(call => [...call, 'Bearer ' + account.accessToken]))
  })
}

test('头像使用签名地址，保存和恢复时立即同步，空地址显示占位', async t => {
  const account = accountFor(3, credentials.student)
  const url = 'https://avatars.example.test/default?signature=test'
  Object.assign(account.user, { avatarUploadId: -1, avatarUrl: url })
  const { page, region } = await openLogin(t, { reply: () => ok(account) })
  const calls = []
  await page.route('https://avatars.example.test/**', route => {
    assert.equal(route.request().headers().authorization, undefined)
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>' })
  })
  await page.route('**/api/files/uploads', route => {
    const meta = route.request().postDataJSON()
    assert.equal(meta.mimeType, 'image/webp')
    assert.ok(meta.fileSize > 0 && meta.fileSize <= 2097152)
    return route.fulfill({ json: ok({ needUpload: false, uploadId: 42 }) })
  })
  await page.route('**/api/system/me/avatar', route => {
    const request = route.request()
    calls.push([request.method(), request.postDataJSON()])
    return route.fulfill({ json: ok(request.method() === 'PUT'
      ? { avatarUploadId: 42, avatarUrl: url + '2' }
      : { avatarUploadId: -1, avatarUrl: null }) })
  })
  await roleButton(region, '学生').click()
  await page.locator('.avatar img').waitFor()
  assert.equal(await page.locator('.avatar img').getAttribute('src'), url)
  await page.locator('.avatar').click()
  const click = name => page.getByRole('button', { name, exact: true }).click()
  await click('编辑头像')
  const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1])
  await page.locator('.profile input[type=file]').setInputFiles({
    name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })
  await click('保存修改')
  await page.locator('.avatar img[src$="test2"]').waitFor()
  assert.equal((await readSession(page)).user.avatarUploadId, 42)
  await click('编辑头像')
  await click('恢复默认头像')
  await click('保存修改')
  await page.locator('.avatar span').waitFor()
  assert.deepEqual(calls, [['PUT', { uploadId: 42 }], ['DELETE', null]])
  assert.equal((await readSession(page)).user.avatarUploadId, -1)
})

test('教师头像加载失败后仅刷新一次，连续失败保留占位', async t => {
  const account = accountFor(2, credentials.teacher)
  const { page, region, requests } = await openLogin(t, { reply: () => ok(account) })
  const urls = []
  await page.route('https://avatars.example.test/**', route => {
    urls.push(route.request().url())
    account.user.avatarUrl = 'https://avatars.example.test/retry'
    return route.fulfill({ status: 403 })
  })
  await roleButton(region, '教师').click()
  await page.locator('.avatar').waitFor()
  account.user.avatarUrl = 'https://avatars.example.test/expired'
  const retry = page.waitForResponse('https://avatars.example.test/retry')
  await page.locator('.avatar').click()
  await retry
  await page.locator('.profile header span').first().waitFor()
  await page.locator('.avatar span').waitFor()
  assert.equal(urls.length, 2)
  assert.equal(requests.profile.length, 3)
})

test('超级管理员切换总览、学校管理和运行监控', async t => {
  const { page, region } = await openLogin(t, { reply: () => ok(accountFor(0, credentials.superAdmin)) })
  const now = Date.now()
  await page.route('**/api/admin/dashboard/runtime', route => route.fulfill({ json: ok({
    requests: { requestCount: 4, windowStartMs: now - 60000, windowEndMs: now,
      minutes: [{ minuteStartMs: now - 60000, requestCount: 4 }] },
  }) }))
  await roleButton(region, '超级管理员').click()
  await page.getByText('1 KB', { exact: true }).waitFor()
  await page.getByRole('link', { name: '学校管理' }).click()
  await page.getByText('该校暂无管理员').waitFor()
  await page.getByRole('link', { name: '运行监控' }).click()
  await page.locator('.chart canvas').first().waitFor()
  await page.getByRole('link', { name: '系统总览' }).click()
  await page.getByText('1 KB', { exact: true }).waitFor()
})

test('运行监控保留快照、暂停后台轮询并在退出时清理', async t => {
  const { page, region } = await openLogin(t, { reply: () => ok(accountFor(0, credentials.superAdmin)) })
  await roleButton(region, '超级管理员').click()
  await page.getByText('1 KB', { exact:true }).waitFor()
  await page.clock.install()
  let calls = 0
  const now = Date.now()
  const snapshot = {
    collectedAtMs:now, startedAtMs:now-60000, uptimeMs:60000, processCpuUsage:null,
    heapUsedBytes:128, heapMaxBytes:512, heapCommittedBytes:256,
    mysql:{status:'UP',checkedAtMs:now}, redis:{status:'TIMEOUT',checkedAtMs:now},
    requests:{windowStartMs:now-60000,windowEndMs:now,requestCount:10,clientErrorCount:1,
      serverErrorCount:1,errorRate:0.2,averageDurationMs:25.5,
      minutes:[{minuteStartMs:now-60000,requestCount:10,clientErrorCount:1,serverErrorCount:1,averageDurationMs:25.5}]},
  }
  await page.route('**/api/admin/dashboard/runtime', route => {
    calls++
    return route.fulfill({ json:calls===2 ? {code:40000,msg:'采集失败'} : ok(snapshot) })
  })
  await page.getByRole('link',{name:'运行监控',exact:true}).click()
  await page.locator('.plots canvas').nth(1).waitFor()
  for (const label of ['不可用','超时','25.0%','20.0%','25.5 ms']) await page.getByText(label,{exact:true}).waitFor()
  await page.clock.fastForward(10100)
  await page.getByText(/刷新失败，以下/).waitFor()
  assert.equal(await page.locator('.plots canvas').count(),2)
  const hide = hidden => page.evaluate(value => {
    Object.defineProperty(document,'hidden',{configurable:true,value})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await hide(true)
  await page.clock.fastForward(31000)
  assert.equal(calls,2)
  await hide(false)
  await page.getByText(/刷新失败，以下/).waitFor({state:'hidden'})
  assert.equal(calls,3)
  await page.locator('.monitor select').selectOption('0')
  await page.clock.fastForward(31000)
  assert.equal(calls,3)
  await page.setViewportSize({width:390,height:844})
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.locator('.monitor select').selectOption('5')
  await page.getByRole('link',{name:'学校管理'}).click()
  await page.getByText('该校暂无管理员').waitFor()
  await page.clock.fastForward(11000)
  assert.equal(calls,3)
})
