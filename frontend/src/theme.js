// Preserve original media colors in same-origin embedded apps.
export function syncFrameMedia(frame) {
  const doc = frame.contentDocument
  if (!doc?.head) return
  doc.getElementById('dl-media-theme')?.remove()
  if (document.documentElement.dataset.theme !== 'dark') return
  const style = doc.createElement('style')
  style.id = 'dl-media-theme'
  style.textContent = 'img, video, canvas, .forum-feed > section:first-child {filter:invert(1) hue-rotate(180deg)} .forum-feed > section:first-child img {filter:none}'
  doc.head.append(style)
}
