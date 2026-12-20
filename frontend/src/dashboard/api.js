import { api, get } from '../api'

const base = '/admin/dashboard'
export const overview = schoolId => get(base + '/overview', { schoolId })
export const distributions = schoolId => get(base + '/distributions', { schoolId })
export const resources = schoolId => get(base + '/resources', { schoolId })
export const runtime = signal => api(base + '/runtime', { signal })

export function trends({ schoolId, startDate, endDate } = {}) {
  if (!!startDate !== !!endDate) throw new Error('请同时选择起止日期。')
  return get(base + '/trends', { schoolId, startDate, endDate })
}

export function schoolRanking({ page = 1, size = 10, sortBy = 'userCount' } = {}) {
  return get(base + '/schools', { page, size, sortBy })
}
