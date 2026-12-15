import { fork } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./reader/', import.meta.url))

// The reader owns its own /api routes, SQLite store and PDF worker paths.
// Only start it for local desktop sessions, on an OS-assigned loopback port.
function attachReader(server) {
  const workers = new Map()
  server.httpServer?.once('close', () => {
    for (const {child} of workers.values()) child.kill()
    workers.clear()
  })
  function start(profile) {
    if (workers.has(profile)) return workers.get(profile).ready
    const child = fork(resolve(root,'server/index.mjs'), [], {
      cwd:root, execArgv:[], windowsHide:true,
      env:{...process.env, PORT:'0', APP_DB_PATH:resolve(root,'data',profile,'learning.sqlite')}
    })
    const ready = new Promise((accept,reject)=>{
      const timer=setTimeout(()=>{ child.kill(); reject(new Error('阅读服务启动超时')) },20000)
      child.once('message',({port})=>{ clearTimeout(timer); accept(port) })
      function stopped(){
        clearTimeout(timer)
        if (workers.get(profile)?.child===child) workers.delete(profile)
        reject(new Error('阅读服务已退出'))
      }
      child.once('error',stopped)
      child.once('exit',stopped)
    })
    workers.set(profile,{child,ready})
    return ready
  }
  server.middlewares.use('/__reader/start',async (req,res)=>{
    const host=req.headers.host
    const key=req.headers['x-reader-profile']
    if (req.method!=='POST' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
      || req.headers.origin!=='http://'+host || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
      || typeof key!=='string' || !/^(demo|student-.{1,160})$/.test(key)) {
      res.writeHead(403).end()
      return
    }
    try {
      const profile=createHash('sha256').update(key).digest('hex')
      const port=await start(profile)
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({port}))
    } catch(error) {
      console.error(error)
      res.writeHead(503).end()
    }
  })
}

export default {name:'local-press-reader',configureServer:attachReader,configurePreviewServer:attachReader}
