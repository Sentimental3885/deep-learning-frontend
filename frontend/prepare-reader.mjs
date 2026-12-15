import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

function npm(...args) {
  execFileSync(process.execPath,[process.env.npm_execpath,...args],{stdio:'inherit',cwd:new URL('./reader/',import.meta.url)})
}
const installed=existsSync('reader/node_modules/express/package.json')
if (!installed) npm('ci','--no-audit','--no-fund')
if (!installed || process.argv.includes('--build') || !existsSync('reader/dist/index.html') || !existsSync('reader/assets/dictionary.sqlite')) {
  npm('run','build')
}
