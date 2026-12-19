// 每次事务结束即关闭连接，只有 commit 后才向按钮报告保存成功。
function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('dl-glass-lab', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('plans')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('plans', mode)
        tx.onabort = () => reject(tx.error)
        const request = run(tx.objectStore('plans'))
        tx.oncomplete = () => resolve(request.result)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export function savePlan(id: string, note: string) {
  return transact('readwrite', store => store.put({ id, note }, id))
}

export async function readPlans(): Promise<Record<string, string>> {
  const plans = await transact('readonly', store => store.getAll())
  return Object.fromEntries(plans.map(({ id, note }) => [id, note]))
}

