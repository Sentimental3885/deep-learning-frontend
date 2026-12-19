import { expect, test, type Page } from '@playwright/test'

async function open(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('textbox')).toBeEnabled()
  await page.locator('.scene').evaluate((img: HTMLImageElement) => img.decode())
}

test('键盘操作、搜索定位、状态与计划持久化', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await open(page)
  await expect(page.locator('.progress [data-glass-ready]')).toBeVisible({ timeout: 15000 })
  const key = (key: string) => page.keyboard.press(key)
  await key('Tab')
  await expect(page.getByRole('button', { name: '学习提醒' })).toBeFocused()
  await key('Enter')
  await expect(page.getByRole('button', { name: '查看任务' })).toBeVisible()
  await key('Escape')
  await expect(page.getByRole('button', { name: '学习提醒' })).toBeFocused()
  await key('Tab')
  await key('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const search = page.getByRole('combobox', { name: '搜索作业或课程' })
  await search.fill('链表')
  await expect(page.getByRole('option', { name: /链表/ })).toBeVisible()
  await key('ArrowDown')
  await key('Enter')
  const heading = page.locator('.detail h3')
  await expect(heading).toHaveText('链表操作练习')
  const course = page.getByRole('combobox', { name: '筛选课程' })
  await course.press('Enter')
  await expect(page.getByRole('option', { name: 'Web 技术' })).toBeVisible()
  await key('ArrowDown')
  await key('Enter')
  await expect(page.locator('.task')).toHaveCount(3)
  await page.getByRole('radio', { name: '全部' }).press('ArrowRight')
  await expect(page.locator('.task')).toHaveCount(2)
  await page.getByRole('button', { name: '上一项' }).press('ArrowRight')
  await expect(page.getByRole('button', { name: '下一项' })).toBeFocused()
  await key('Enter')
  await expect(heading).toContainText('小组项目')
  await page.getByRole('switch').press('Space')
  await expect(page.locator('.task')).toHaveCount(1)
  await expect(heading).toHaveText('项目需求文档')
  await page.getByRole('textbox').fill('整理问题清单')
  await page.getByRole('button', { name: '保存计划' }).press('Enter')
  await expect(page.getByText('计划已保存到本机')).toBeVisible()
  await expect(page.locator('button[data-state=success]')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('textbox')).toHaveValue('整理问题清单')
  await expect(page.getByText('已完成 2 / 5 项')).toBeVisible()
  expect(errors).toEqual([])
})

test('深色、浅色与窄屏', async ({ page }) => {
  await open(page)
  for (const [width, height] of [[1366, 940], [1024, 768], [820, 1024], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height })
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme })
      await open(page)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(excess, theme + width).toBe(0)
      await expect(page.getByRole('heading', { name: '学习乐园' })).toBeInViewport()
    }
  }
  await page.getByRole('button', { name: /条件概率练习/ }).click()
  await expect(page.locator('.detail h3')).toBeInViewport()
  await page.getByRole('switch').click()
  await expect(page.getByRole('switch')).toBeChecked()
})

test('减少动态效果后仍可操作', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await page.getByRole('radio', { name: '待完成' }).click()
  await expect(page.locator('.task')).toHaveCount(4)
  await page.getByRole('switch').press('Space')
  await expect(page.locator('.task')).toHaveCount(3)
  await expect(page.locator('[data-glass-traveling]')).toHaveCount(0)
})

test('禁用 WebGL 后验证内置降级与本机保存', async ({ playwright, baseURL, channel }) => {
  const browser = await playwright.chromium.launch({ channel, args: ['--disable-webgl'] })
  try {
    const page = await browser.newPage({ baseURL })
    await open(page)
    expect(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))).toBe(false)
    await expect(page.locator('[data-glass-ready]')).toHaveCount(0)
    await page.getByRole('combobox', { name: '筛选课程' }).click()
    await page.getByRole('option', { name: '数据结构' }).click()
    await expect(page.locator('.task')).toHaveCount(1)
    await page.getByRole('switch').press('Space')
    await expect(page.getByRole('switch')).toBeChecked()
    await page.getByRole('textbox').fill('构造链表边界用例')
    await page.getByRole('button', { name: '保存计划' }).click()
    await expect(page.getByText('计划已保存到本机')).toBeVisible()
    await page.screenshot({ path: 'test-results/no-gl.png', fullPage: true })
  } finally {
    await browser.close()
  }
})
