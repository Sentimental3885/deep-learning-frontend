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
export function setAccount(account) {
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

let refreshRequest
async function transport(path, { method = 'GET', body, token, query, signal } = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  }
  const response = await fetch(baseUrl + path + (search.size ? '?' + search : ''), {
    method,
    signal,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError('连接后端失败，请检查网络或服务是否启动。', 0)
  })
  const envelope = await response.json().catch(() => null)
  if (!response.ok || envelope?.code !== 0) {
    throw new ApiError(envelope?.msg || '服务暂时无法响应，请稍后重试。', response.status, envelope?.code)
  }
  return envelope.data
}

export async function api(path, options = {}) {
  const account = session.account
  if (demoEnabled && account?.demo && !options.public) {
    const { demo } = await import('./demo.js')
    return demo(path, options)
  }
  if (options.public) return transport(path, options)
  try {
    return await transport(path, { ...options, token: account?.accessToken })
  } catch (error) {
    if (error.code === 40301 && session.account) {
      setAccount({ ...session.account, user: { ...session.account.user, mustChangePassword: true } })
      throw error
    }
    if (error.code !== 40103 || !account?.refreshToken) {
      if (account && [40102, 40104, 40105].includes(error.code)) setAccount(null)
      throw error
    }
    if (session.account?.refreshToken === account.refreshToken) {
      const refreshToken = account.refreshToken
      refreshRequest ||= transport('/auth/refresh', { method: 'POST', token: refreshToken })
        .then(tokens => {
          if (session.account?.refreshToken === refreshToken) setAccount({ ...account, ...tokens })
        })
        .catch(failure => {
          if ([40104, 40105].includes(failure.code) && session.account?.refreshToken === refreshToken) setAccount(null)
          throw failure
        })
        .finally(() => { refreshRequest = null })
      await refreshRequest
    }
    if (!session.account || session.account.user?.userId !== account.user?.userId) throw error
    return transport(path, { ...options, token: session.account.accessToken })
  }
}

export const get = (path, query) => api(path, { query })
export const post = (path, body) => api(path, { method: 'POST', body })
export const put = (path, body) => api(path, { method: 'PUT', body })
export const patch = (path, body) => api(path, { method: 'PATCH', body })

export async function logout() {
  const account = session.account
  try {
    if (account?.refreshToken) await transport('/auth/logout', { method: 'POST', token: account.refreshToken })
  } finally {
    setAccount(null)
  }
}

export function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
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
    request.open('PUT', url)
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
  const url = new URL(downloadUrl, location.href)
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
