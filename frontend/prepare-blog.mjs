import { existsSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('./blog/', import.meta.url))
const options = { cwd, stdio: 'inherit' }
if (!existsSync(new URL('./blog/node_modules/vite/package.json', import.meta.url))) {
  execSync('npm ci --ignore-scripts --no-audit --no-fund', options)
}
execSync('npm run build -- --base=/deepblog/ --outDir=../public/deepblog --emptyOutDir', options)
