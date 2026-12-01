const _ = require('lodash')
const { parseDateInput } = require('../utils/helpers')
const Stats = require('./stats')

const EDITABLE_FIELDS = ['date', 'title', 'money', 'ps', 'type']

class HttpError extends Error {
  constructor (status, message) {
    super(message)
    this.status = status
  }
}

const defaultDeps = () => ({
  verifyIdToken: require('./liffAuth').verifyIdToken,
  users: require('./users'),
  ledger: require('./ledger'),
})

// 傳給前端的欄位，undefined、null 一律當作空字串
const toPublic = record => _.mapValues(_.pick(record, ['id', 'date', 'type', 'title', 'money', 'ps']), value => value ?? '')

const authenticate = async (token, deps) => {
  if (!token) throw new HttpError(401, '請重新開啟頁面')
  let userId
  try {
    userId = await deps.verifyIdToken(token)
  } catch (err) {
    throw new HttpError(401, '登入已過期，請重新開啟頁面')
  }
  if (!deps.users.isAllowed(userId)) throw new HttpError(403, '你不在使用名單內')
  return userId
}

const getMonth = async ({ query }, deps) => {
  const month = _.toString(query.month)
  if (!/^\d{4}\.(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, '月份格式不正確')
  const records = await deps.ledger.queryByMonth(month)
  const stats = Stats.monthStats(records)
  return {
    month,
    records: _.map(records, toPublic),
    summary: { income: stats.income.total, spend: stats.spend.total, balance: stats.income.total - stats.spend.total },
    stats,
  }
}

// 檢查前端送來的欄位，只收可修改的欄位，值不合法會丟出 400
const parseChanges = (body, deps) => {
  const changes = {}
  _.each(EDITABLE_FIELDS, field => {
    if (!_.has(body, field)) return
    let value = _.toString(body[field]) // null、undefined 會變成空字串
    if (field === 'date') value = _.replace(value, /-/g, '/') // <input type="date"> 是 2026-11-30
    try {
      changes[field] = deps.ledger.normalizeValue(field, value, parseDateInput)
    } catch (err) {
      throw new HttpError(400, err.message)
    }
  })
  return changes
}

const patchRecord = async ({ id, body }, userId, deps) => {
  const changes = parseChanges(body || {}, deps)
  const before = await deps.ledger.findById(id)
  if (!before) throw new HttpError(404, '找不到這筆資料，可能已被刪除')
  const changed = _.pickBy(changes, (value, field) => before[field] !== value)
  if (_.isEmpty(changed)) return { record: toPublic(before), changed: false }
  const { after } = await deps.ledger.update(id, changed, deps.users.getName(userId))
  return { record: toPublic(after), changed: true }
}

const deleteRecord = async ({ id }, userId, deps) => {
  const removed = await deps.ledger.remove(id, deps.users.getName(userId))
  return { removed: toPublic(removed) }
}

/**
 * 處理 /api/* 請求，不依賴 express，方便測試
 * @param {object} req { method, route, query, body, token }
 * @returns {Promise<{status:number, body:object}>}
 */
exports.handle = async (req, deps = defaultDeps()) => {
  try {
    const userId = await authenticate(req.token, deps)
    const { method, route } = req

    if (method === 'GET' && route === '/api/month') return { status: 200, body: await getMonth(req, deps) }

    const m = route.match(/^\/api\/records\/(\d+)$/)
    if (m && method === 'PATCH') return { status: 200, body: await patchRecord({ id: m[1], body: req.body }, userId, deps) }
    if (m && method === 'DELETE') return { status: 200, body: await deleteRecord({ id: m[1] }, userId, deps) }

    throw new HttpError(404, '找不到')
  } catch (err) {
    if (err instanceof HttpError) return { status: err.status, body: { error: err.message } }
    // 找不到資料等一般錯誤也回給前端顯示
    return { status: err.status && err.status < 600 ? err.status : 500, body: { error: err.message } }
  }
}
