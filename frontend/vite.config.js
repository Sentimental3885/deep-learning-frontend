import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import readerService from './reader-service.mjs'
import { showcasePlugin } from './showcase.mjs'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'SHOWCASE_'])
  const { VITE_PROXY_TARGET = 'https://deep-learning.sentiexception.com', VITE_STORAGE_HOST } = env
  const storageHost = VITE_STORAGE_HOST ?? (command === 'serve'
    ? 'dl-bucket-545432115058-ap-northeast-1-an.s3.ap-northeast-1.amazonaws.com' : '')
  const showcase = env.SHOWCASE_ORIGIN && (mode === 'showcase' || (mode === 'development' && command === 'serve'))
  if (showcase && env.VITE_API_BASE_URL && env.VITE_API_BASE_URL !== '/api') {
    throw new Error('演示环境请使用同源 /api 代理。')
  }
  const target = { target: showcase ? env.SHOWCASE_ORIGIN : VITE_PROXY_TARGET, changeOrigin: true }
  const proxy = { '/api': target, '/auth': target }
  if (storageHost) {
    proxy['/_files/'] = {
      target: 'https://' + storageHost,
      changeOrigin: true,
      rewrite: path => path.slice('/_files'.length),
      bypass(req, res) {
        if (!['GET', 'PUT'].includes(req.method) || !req.url.includes('X-Amz-Signature=')) return false
        for (const name of ['authorization', 'cookie', 'origin', 'referer']) delete req.headers[name]
        res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'")
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Cache-Control', 'private, no-store')
      },
    }
  }
  return {
    define: { 'import.meta.env.VITE_STORAGE_HOST': JSON.stringify(storageHost) },
    base: './',
    plugins: [vue(), mode === 'reader' && readerService, showcase && showcasePlugin(env)],
    server: {
      port: 3000, strictPort: true, proxy,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/reader/data/**', '**/*.sqlite*'] },
      watch: { ignored: ['**/reader/data/**','**/reader/dist/**'] },
    },
    preview: { proxy },
  }
})
