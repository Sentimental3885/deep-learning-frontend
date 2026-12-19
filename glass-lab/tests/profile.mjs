// 在构建产物外采样。只在测试浏览器记录 WebGL 调用，所有调用原样交给浏览器。
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4184, strictPort: true } })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 940 }, colorScheme: 'light' })
  await page.addInitScript(() => {
    const contexts = new WeakSet()
    const stats = window.stats = { contexts: 0, draws: 0, created: 0, deleted: 0, long: [], first: 0 }
    new PerformanceObserver(list => {
      stats.long.push(...list.getEntries().map(e => Math.round(e.duration)))
    }).observe({ type: 'longtask', buffered: true })
    const proto = WebGL2RenderingContext.prototype
    for (const [name, key] of Object.entries({ drawArrays: 'draws', createTexture: 'created', deleteTexture: 'deleted' })) {
      const method = proto[name]
      proto[name] = function (...args) {
        if (!contexts.has(this)) {
          contexts.add(this)
          stats.contexts++
          const info = this.getExtension('WEBGL_debug_renderer_info')
          if (info) stats.gpu = this.getParameter(info.UNMASKED_RENDERER_WEBGL)
        }
        stats[key]++
        if (!stats.first && key === 'draws') stats.first = Math.round(performance.now())
        return Reflect.apply(method, this, args)
      }
    }
  })
  const read = () => page.evaluate(() => ({
    ...window.stats, textures: window.stats.created - window.stats.deleted,
    canvas: document.querySelectorAll('canvas').length,
    ready: document.querySelectorAll('[data-glass-ready]').length,
  }))
  console.log('Browser', browser.version())
  await page.goto('http://127.0.0.1:4184')
  await page.waitForSelector('button[data-glass-ready]')
  await page.waitForTimeout(3200)
  console.log('initial', await read())
  const canvasHosts = () => page.locator('canvas').evaluateAll(items => items.map(c => c.parentElement.dataset.slot ?? c.parentElement.tagName))
  console.log('before', await canvasHosts())
  const select = page.getByRole('combobox', { name: '筛选课程' })
  const bell = page.getByRole('button', { name: '学习提醒' })
  const tab = page.getByRole('radio')
  await page.evaluate(() => {
    window.stats.long = []
    window.times = []
    function frame(t) {
      if (!window.times) return
      window.times.push(t)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  for (let i = 0; i < 5; i++) {
    for (const trigger of [select, bell]) {
      await trigger.click()
      await page.waitForTimeout(640)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(560)
    }
    await tab.nth(i % 2 ? 0 : 1).click()
    await page.waitForTimeout(550)
    console.log('cycle', i + 1, await read())
  }
  console.log('frames', await page.evaluate(() => {
    const times = window.times
    window.times = null
    const dt = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
    return {
      fps: Math.round(dt.length * 1000 / (times.at(-1) - times[0])),
      intervals: dt.length, p95: dt[Math.floor(dt.length * 0.95)].toFixed(1),
      over33ms: dt.filter(x => x > 33.4).length,
    }
  }))
  await page.mouse.move(1, 1)
  await page.waitForTimeout(3000)
  const before = await read()
  await page.waitForTimeout(2000)
  const after = await read()
  console.log('after', await canvasHosts())
  console.log('settled', after, 'idle draws over 2s', after.draws - before.draws)
} finally {
  await browser.close()
  await server.close()
}

