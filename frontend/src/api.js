import { reactive } from 'vue'

export const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === 'true'
export const readerEnabled = import.meta.env.MODE === 'reader' ||
  (import.meta.env.VITE_ENABLE_READER === 'true' && !!import.meta.env.VITE_READER_URL)
const baseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')
const storageKey = 'deep-sleep-student'
function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey))
    if (saved?.demo && !demoEnabled) return null
    return saved
  } catch {
    return null
  }
}

export const session = reactive({ account: readSession() })
let sessionController = new AbortController()
let generation = 0
let refreshRequest
const cache = new Map()

export function setAccount(account) {
  sessionController.abort()
  sessionController = new AbortController()
  generation++
  refreshRequest = null
  cache.clear()
  updateAccount(account)
}

export function updateAccount(account) {
  session.account = account
  if (account) sessionStorage.setItem(storageKey, JSON.stringify(account))
  else sessionStorage.removeItem(storageKey)
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

const messages = {
  40101: '学校、学工号或密码有误。',
  40301: '请先修改密码。',
  42900: '登录过于频繁，请稍后再试。',
  40906: '该学工号已被使用。',
  40910: '学校名称已存在。',
  50303: '助手暂时繁忙，请稍后重试。',
}

async function transport(path, { method = 'GET', body, token, query, signal, returnMessage } = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  }
  const url = baseUrl + path + (search.size ? '?' + search : '')
  const timeout = AbortSignal.timeout(path.startsWith('/ai/') ? 110000 : 20000)
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  const request = {
    method,
    signal: requestSignal,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }
  // Retry one transient read. Mutations may already have reached the server.
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, request)
      const envelope = await response.json().catch(() => null)
      requestSignal.throwIfAborted()
      if (response.ok && envelope?.code === 0) return returnMessage ? envelope.msg : envelope.data
      const fallback = response.status >= 500 ? '服务暂时不可用，请稍后重试。' : '响应格式异常，请检查接口地址。'
      throw new ApiError(messages[envelope?.code] || envelope?.msg || fallback, response.status, envelope?.code)
    } catch (error) {
      if (requestSignal.aborted) {
        if (requestSignal.reason?.name === 'TimeoutError') throw new ApiError('请求超时，请重试。', 0)
        throw requestSignal.reason
      }
      const transient = error instanceof TypeError || [502,503,504].includes(error.status)
      if (!attempt && transient && method === 'GET') continue
      if (error instanceof ApiError) throw error
      throw new ApiError('连接后端失败，请检查网络或服务是否启动。', 0)
    }
  }
}

function checkSession(version) {
  if (generation !== version) throw new ApiError('登录状态已变更，请重新操作。', 401)
}

async function refresh(version, token) {
  try {
    const tokens = await transport('/auth/refresh', { method:'POST', token })
    checkSession(version)
    updateAccount({ ...session.account, ...tokens })
  } finally {
    if (version === generation) refreshRequest = null
  }
}

export async function api(path, options = {}) {
  if (options.public) return transport(path, options)
  const version = generation
  const account = session.account
  if (!account) throw new ApiError('请先登录。', 401)
  const signal = options.signal ? AbortSignal.any([sessionController.signal, options.signal]) : sessionController.signal
  const mutation = options.method && options.method !== 'GET'
  if (mutation) cache.clear()
  if (demoEnabled && account.demo) {
    const { demo } = await import('./demo.js')
    return demo(path, options)
  }
  for (let attempt = 0; ; attempt++) {
    checkSession(version)
    const { accessToken, refreshToken } = session.account
    try {
      const result = await transport(path, { ...options, signal, token:accessToken })
      checkSession(version)
      if (mutation) cache.clear()
      return result
    } catch (error) {
      checkSession(version)
      if (!attempt && error.code === 40103 && refreshToken) {
        if (session.account.refreshToken === refreshToken) {
          refreshRequest ??= refresh(version, refreshToken)
          try {
            await refreshRequest
          } catch (failure) {
            if (version === generation && [40102,40104,40105].includes(failure.code)) setAccount(null)
            throw failure
          }
        }
        continue
      }
      if (error.code === 40301) {
        updateAccount({ ...session.account, user:{ ...session.account.user, mustChangePassword:true } })
      }
      if ([40102,40103,40104,40105].includes(error.code) && accessToken === session.account.accessToken) setAccount(null)
      throw error
    }
  }
}

// Only share immutable reads. Lists edited in-place by views must remain independent.
export function get(path, query) {
  if (!['/academic/terms','/learning/calendar','/notifications/unread-count'].includes(path)) return api(path, { query })
  const key = path + JSON.stringify(query ?? {})
  const cached = cache.get(key)
  if (cached && cached.expires > Date.now()) return cached.promise
  const ttl = path === '/notifications/unread-count' ? 5000 : 30000
  const promise = api(path, { query }).catch(error => {
    if (cache.get(key)?.promise === promise) cache.delete(key)
    throw error
  })
  if (cache.size >= 50) cache.delete(cache.keys().next().value)
  cache.set(key, { promise, expires:Date.now() + ttl })
  return promise
}
export const post = (path, body) => api(path, { method: 'POST', body })
export const put = (path, body) => api(path, { method: 'PUT', body })
export const patch = (path, body) => api(path, { method: 'PATCH', body })

export async function logout() {
  const token = session.account?.refreshToken
  setAccount(null)
  if (token) await transport('/auth/logout', { method:'POST', token })
}

export function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

// Only relay signed objects for the configured bucket. Never forward API credentials.
function storageUrl(value) {
  const url = new URL(value, location.href)
  const host = import.meta.env.VITE_STORAGE_HOST
  if (host && url.origin === 'https://' + host && url.searchParams.has('X-Amz-Signature')) {
    return new URL('/_files' + url.pathname + url.search, location.origin)
  }
  return url
}

function putUploadFile(file, url, headers, signal, onProgress) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const request = new XMLHttpRequest()
    const abort = () => request.abort()
    const cleanup = () => signal?.removeEventListener('abort', abort)
    request.upload.onprogress = event => {
      if (event.lengthComputable && event.total) {
        onProgress('uploading', Math.min(100, Math.floor(event.loaded / event.total * 100)))
      }
    }
    request.open('PUT', storageUrl(url))
    request.timeout = 300000
    request.ontimeout = () => reject(new ApiError('文件传输超时，请重试。', 0))
    for (const [name, value] of Object.entries(headers ?? {})) request.setRequestHeader(name, value)
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(new Error('文件传输失败，请重试。'))
    }
    request.onerror = () => reject(new Error('文件传输失败，请检查网络后重试。'))
    request.onabort = () => reject(signal?.reason ?? new DOMException('上传已取消', 'AbortError'))
    request.onloadend = cleanup
    signal?.addEventListener('abort', abort, { once: true })
    try {
      request.send(file)
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}

export async function upload(file, signal, onProgress = () => {}) {
  if (demoEnabled && session.account?.demo) {
    const { addDemoFile } = await import('./demo.js')
    signal?.throwIfAborted()
    onProgress('saving', null)
    return addDemoFile(file)
  }
  const bytes = await file.arrayBuffer()
  const digest = crypto.subtle
    ? await crypto.subtle.digest('SHA-256', bytes)
    : (await import('@noble/hashes/sha2.js')).sha256(new Uint8Array(bytes))
  signal?.throwIfAborted()
  const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  const { needUpload, uploadId, sessionId, uploadUrl, uploadHeaders } = await post('/files/uploads', {
    originalFilename: file.name, fileSize: file.size, mimeType: file.type || 'application/octet-stream', sha256,
  })
  if (!needUpload) return uploadId
  try {
    onProgress('uploading', 0)
    await putUploadFile(file, uploadUrl, uploadHeaders, signal, onProgress)
    signal?.throwIfAborted()
    onProgress('confirming', 100)
    return await post('/files/uploads/' + sessionId + '/complete')
  } catch (error) {
    await api('/files/uploads/' + sessionId, { method: 'DELETE' }).catch(() => {})
    throw error
  }
}

export const removeDraft = uploadId => api('/files/uploads/drafts/' + uploadId, { method: 'DELETE' })
export async function fileDownloadInfo(file, contextType, contextId, preview) {
  const uploadId = file.uploadId ?? file.id
  const { downloadUrl, filename, fileSize, mimeType } = await get('/files/' + uploadId + '/download', { contextType, contextId, preview })
  if (typeof downloadUrl !== 'string' || !downloadUrl) throw new Error('文件地址无效。')
  const url = storageUrl(downloadUrl)
  if (!['https:', 'http:', 'blob:'].includes(url.protocol)) throw new Error('文件地址无效。')
  return { url, filename: filename || file.filename || file.originalFilename || '附件', fileSize, mimeType }
}

function saveDownload(url, filename) {
  const link = document.createElement('a')
  link.href = url.href
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  if (url.protocol === 'blob:') setTimeout(() => URL.revokeObjectURL(url.href), 60_000)
}

export async function downloadFile(file, contextType, contextId, onProgress = () => {}) {
  const { url, filename, fileSize, mimeType } = await fileDownloadInfo(file, contextType, contextId, false)
  if (url.protocol === 'blob:') {
    saveDownload(url, filename)
    return 'ready'
  }
  const limit = 32 * 1024 * 1024
  const nativeDownload = () => {
    saveDownload(url, filename)
    return 'browser'
  }
  if (Number(fileSize) > limit) return nativeDownload()
  const response = await fetch(url).catch(() => null)
  if (!response) return nativeDownload()
  if (!response.ok) throw new Error('文件下载失败，请重试。')
  const total = Number(fileSize) || Number(response.headers.get('Content-Length'))
  if (total > limit || !response.body) {
    await response.body?.cancel()
    return nativeDownload()
  }
  onProgress(total > 0 ? 0 : null)
  const reader = response.body.getReader()
  const chunks = []
  let received = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.byteLength
      if (received > limit) {
        await reader.cancel()
        return nativeDownload()
      }
      chunks.push(value)
      if (total > 0) onProgress(Math.min(99, Math.floor(received / total * 100)))
    }
  } finally {
    reader.releaseLock()
  }
  const blob = new Blob(chunks, { type: mimeType || response.headers.get('Content-Type') || 'application/octet-stream' })
  saveDownload(new URL(URL.createObjectURL(blob)), filename)
  onProgress(100)
  return 'ready'
}

export async function openFile(file, contextType, contextId, preview = false) {
  if (!preview) return downloadFile(file, contextType, contextId)
  const destination = window.open('about:blank', '_blank')
  if (destination) destination.opener = null
  try {
    const { url, filename } = await fileDownloadInfo(file, contextType, contextId, true)
    if (!destination && url.protocol === 'blob:') {
      saveDownload(url, filename)
      return
    }
    if (url.protocol === 'blob:') {
      setTimeout(() => URL.revokeObjectURL(url.href), 60_000)
    }
    if (destination) destination.location = url.href
    else location.assign(url.href)
  } catch (error) {
    destination?.close()
    throw error
  }
}
