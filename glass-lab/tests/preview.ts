import { preview } from 'vite'
import type { FullConfig } from '@playwright/test'

export default async function start(config: FullConfig) {
  const url = new URL(config.projects[0].use.baseURL!)
  const server = await preview({ preview: { host: url.hostname, port: Number(url.port), strictPort: true } })
  return () => server.close()
}
