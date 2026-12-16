import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import readerService from './reader-service.mjs'

export default defineConfig(({ mode }) => {
  const { VITE_PROXY_TARGET = 'https://deep-learning.sentiexception.com' } = loadEnv(mode, process.cwd())
  const target = { target: VITE_PROXY_TARGET, changeOrigin: true }
  return {
    base: './',
    plugins: [vue(), mode === 'reader' && readerService],
    server: {
      port: 3000, strictPort: true, proxy: { '/api': target, '/auth': target },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/reader/data/**', '**/*.sqlite*'] },
      watch: { ignored: ['**/reader/data/**','**/reader/dist/**'] },
    },
    preview: { proxy: { '/api': target, '/auth': target } },
  }
})
