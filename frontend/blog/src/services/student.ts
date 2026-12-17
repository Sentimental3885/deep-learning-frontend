import type { Article, UserProfile } from '../types'

interface Post {
  id: number
  authorUserId: number
  title: string
  content?: string
  categoryId: number
  categoryName: string
  createdAt: string
}
interface Bridge {
  user: { id: number; name: string }
  categories(): Promise<{id:number; name:string}[]>
  posts(page:number, size:number, categoryId?:number): Promise<{items:Post[]; total:number}>
  detail(id:number): Promise<Post>
  publish(data:Pick<Post, 'title'|'categoryId'|'content'>): Promise<Post>
}
interface Query { cursor?:string; size?:number; categoryId?:number; keyword?:string; authorId?:number }

// A configured original blog backend always uses its own authentication and APIs.
export const studentBridge = !import.meta.env.VITE_API_BASE_URL && window.parent !== window &&
  window.parent.location.origin === location.origin
  ? (window.parent as Window & { deepSleepForum?:Bridge }).deepSleepForum : undefined

export function studentServices<T extends object>(api:Bridge, original:T): T {
  const profile = (id:number): UserProfile => {
    const name = id === api.user.id ? api.user.name : '同学 ' + id
    return { id, displayName:name, username:name, role:'user', status:1, createdAt:'' }
  }
  const article = (p:Post): Article => ({
    ...p, authorId:p.authorUserId, authorName:profile(p.authorUserId).displayName,
    updatedAt:p.createdAt, publishedAt:p.createdAt, content:p.content || '',
    summary:null, coverKey:null, tags:[], status:1, liked:false,
    likeCount:0, commentCount:0, viewCount:0,
  })
  const details = new Map<number, Promise<Article>>()
  function detail(id:number) {
    if (!details.has(id)) {
      if (details.size >= 80) details.delete(details.keys().next().value!)
      details.set(id, api.detail(id).then(article).catch(e => { details.delete(id); throw e }))
    }
    return details.get(id)!
  }
  async function list(q:Query = {}) {
    const size = q.size || 6
    let page = Number(q.cursor || 1)
    const items:Article[] = []
    let hasMore = false
    do {
      const result = await api.posts(page, size, q.categoryId)
      hasMore = page * size < result.total && result.items.length > 0
      page++
      const filtered = result.items.filter(p =>
        (!q.authorId || p.authorUserId === q.authorId) &&
        (!q.keyword || (p.title + ' ' + profile(p.authorUserId).displayName).toLowerCase().includes(q.keyword.toLowerCase())))
      // The forum list omits body text used by the original home cards.
      items.push(...await Promise.all(filtered.map(p =>
        p.content != null ? article(p) : detail(p.id).catch(() => article(p)))))
    } while (hasMore && !items.length)
    return { items, hasMore, nextCursor:hasMore ? String(page) : null }
  }
  async function all(q:Query = {}) {
    const items:Article[] = []
    let cursor:string|undefined
    do {
      const result = await list({ ...q, cursor, size:20 })
      items.push(...result.items)
      cursor = result.nextCursor || undefined
    } while (cursor)
    return items
  }
  const methods:Record<string,unknown> = {
    getCurrentUser: async () => profile(api.user.id),
    getProfile: async (id:number) => profile(id),
    getCategories: async () => (await api.categories()).map(c => ({
      categoryId:c.id, name:c.name, description:'', enabled:true,
    })),
    getArticles:list, getAllArticles:all, getArticleDetail:detail,
    getAllMyArticles:(q:Query) => all({ ...q, authorId:api.user.id }),
    createArticle:async (data:Post & {tagNames?:string[]}) => {
      if (data.tagNames?.length) throw new Error('课设接口暂不支持标签，请移除标签后发布。')
      return article(await api.publish(data))
    },
  }
  // Never send an unsupported blog call to an unrelated student endpoint.
  return new Proxy(original, {
    get(_, key) {
      return methods[String(key)] ?? (async () => {
        throw new Error('课设后端尚未提供此接口，需要连接 DeepSleep Blog 后端。')
      })
    },
  })
}
