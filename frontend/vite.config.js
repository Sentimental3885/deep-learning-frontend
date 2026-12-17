import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import readerService from './reader-service.mjs'
import { Readable } from 'node:stream'

const storageOrigin = 'https://dl-bucket-545432115058-ap-northeast-1-an.s3.ap-northeast-1.amazonaws.com'
const materialPreview = {
  name: 'material-preview',
  configureServer(server) {
    server.middlewares.use('/__material', async (req, res) => {
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
        res.writeHead(405).end()
        return
      }
      try {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 16384) return res.writeHead(413).end()
        }
        const url = new URL(JSON.parse(body).url)
        if (url.origin !== storageOrigin || !url.searchParams.has('X-Amz-Signature')) {
          return res.writeHead(403).end()
        }
        const controller = new AbortController()
        res.on('close', () => controller.abort())
        const file = await fetch(url, { redirect: 'error', signal: controller.signal })
        if (!file.ok) {
          await file.body?.cancel()
          return res.writeHead(file.status).end()
        }
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' })
        Readable.fromWeb(file.body).on('error', () => res.destroy()).pipe(res)
      } catch {
        if (!res.headersSent) res.writeHead(502).end()
        else res.destroy()
      }
    })
  },
}

export default defineConfig(({ mode, command }) => {
  const { VITE_PROXY_TARGET = 'https://deep-learning.sentiexception.com' } = loadEnv(mode, process.cwd())
  const target = { target: VITE_PROXY_TARGET, changeOrigin: true }
  return {
    base: './',
    define: {
      'import.meta.env.STORAGE_ORIGIN': JSON.stringify(storageOrigin),
      'import.meta.env.API_ORIGIN': JSON.stringify(command === 'build' ? new URL(VITE_PROXY_TARGET).origin : ''),
    },
    plugins: [vue(), readerService, materialPreview],
    server: {
      host: '127.0.0.1', port: 5173, strictPort: false, proxy: { '/api': target, '/auth': target },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/reader/data/**', '**/*.sqlite*'] },
      watch: { ignored: ['**/reader/data/**','**/reader/dist/**'] },
    },
    preview: { proxy: { '/api': target, '/auth': target } },
  }
})
