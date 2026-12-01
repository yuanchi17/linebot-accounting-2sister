const test = require('node:test')
const assert = require('node:assert')
const { handle } = require('../src/services/liffApi')
const { normalizeValue } = require('../src/services/ledger')
const { liffUrl } = require('../src/utils/liff')

const RECORDS = [
  { id: '20260002', date: '2026.11.30', type: '支出', title: '午餐', money: 120, ps: '便當', rowNumber: 3 },
  { id: '20260001', date: '2026.11.29', type: '收入', title: '薪水', money: 30000, ps: '', rowNumber: 2 },
]

// 替身：不連 LINE 與 Google
const makeDeps = ({ allowed = true, validToken = 'good' } = {}) => {
  const calls = { update: [], remove: [] }
  return {
    calls,
    verifyIdToken: async token => {
      if (token !== validToken) throw new Error('bad token')
      return 'U123'
    },
    users: { isAllowed: () => allowed, getName: () => '小明' },
    ledger: {
      normalizeValue,
      queryByMonth: async month => (month === '2026.11' ? RECORDS : []),
      findById: async id => RECORDS.find(r => r.id === id),
      update: async (id, changes, user) => {
        calls.update.push({ id, changes, user })
        return { after: { ...RECORDS.find(r => r.id === id), ...changes } }
      },
      remove: async (id, user) => {
        calls.remove.push({ id, user })
        return RECORDS.find(r => r.id === id)
      },
    },
  }
}

const call = (req, deps = makeDeps()) => handle({ method: 'GET', query: {}, token: 'good', ...req }, deps)

test('沒有 token、token 驗證失敗回 401；不在名單回 403', async () => {
  assert.strictEqual((await call({ route: '/api/month', token: '' })).status, 401)
  assert.strictEqual((await call({ route: '/api/month', token: 'bad' })).status, 401)
  assert.strictEqual((await call({ route: '/api/month', query: { month: '2026.11' } }, makeDeps({ allowed: false }))).status, 403)
})

test('GET /api/month：回傳明細、總額與統計', async () => {
  const { status, body } = await call({ route: '/api/month', query: { month: '2026.11' } })
  assert.strictEqual(status, 200)
  assert.deepStrictEqual(body.summary, { income: 30000, spend: 120, balance: 29880 })
  assert.strictEqual(body.records.length, 2)
  assert.ok(!('rowNumber' in body.records[0]), '不應該把試算表列號傳給前端')
  assert.deepStrictEqual(body.stats.spend.items.map(i => i.title), ['午餐'])
})

test('GET /api/month：月份格式不正確回 400', async () => {
  for (const month of [undefined, '2026-11', '2026.13', 'abc']) {
    assert.strictEqual((await call({ route: '/api/month', query: { month } })).status, 400)
  }
})

test('PATCH：只更新有變動的欄位，日期接受 2026-11-30 格式', async () => {
  const deps = makeDeps()
  const { status, body } = await call({
    method: 'PATCH',
    route: '/api/records/20260002',
    body: { type: '支出', date: '2026-11-30', title: '午餐', money: '150', ps: '便當' },
  }, deps)
  assert.strictEqual(status, 200)
  assert.strictEqual(body.changed, true)
  assert.deepStrictEqual(deps.calls.update, [{ id: '20260002', changes: { money: 150 }, user: '小明' }])
})

test('PATCH：沒有任何變動不寫入；不合法的值回 400；找不到回 404', async () => {
  const deps = makeDeps()
  const same = await call({ method: 'PATCH', route: '/api/records/20260002', body: { title: '午餐', money: 120 } }, deps)
  assert.strictEqual(same.body.changed, false)
  assert.strictEqual(deps.calls.update.length, 0)

  const bad = await call({ method: 'PATCH', route: '/api/records/20260002', body: { money: '-5' } }, deps)
  assert.strictEqual(bad.status, 400)
  const badDate = await call({ method: 'PATCH', route: '/api/records/20260002', body: { date: '2026-02-30' } }, deps)
  assert.strictEqual(badDate.status, 400)

  const missing = await call({ method: 'PATCH', route: '/api/records/99999999', body: { money: 1 } }, deps)
  assert.strictEqual(missing.status, 404)
})

test('PATCH：不會收可修改欄位以外的內容（例如 id、記錄者）', async () => {
  const deps = makeDeps()
  await call({ method: 'PATCH', route: '/api/records/20260002', body: { money: 200, id: '1', 記錄者: 'x' } }, deps)
  assert.deepStrictEqual(deps.calls.update[0].changes, { money: 200 })
})

test('DELETE：刪除並記錄操作者；不認得的路徑回 404', async () => {
  const deps = makeDeps()
  const { status } = await call({ method: 'DELETE', route: '/api/records/20260001' }, deps)
  assert.strictEqual(status, 200)
  assert.deepStrictEqual(deps.calls.remove, [{ id: '20260001', user: '小明' }])
  assert.strictEqual((await call({ route: '/api/nothing' })).status, 404)
  assert.strictEqual((await call({ method: 'DELETE', route: '/api/records/abc' })).status, 404)
})

test('liffUrl：有 LIFF_ID 才有網址，沒有就回空字串', () => {
  const old = process.env.LIFF_ID
  delete process.env.LIFF_ID
  assert.strictEqual(liffUrl({ tab: 'stats', month: '2026.11' }), '')
  process.env.LIFF_ID = '1234-abcd'
  assert.strictEqual(liffUrl({ tab: 'stats', month: '2026.11' }), 'https://liff.line.me/1234-abcd?tab=stats&month=2026.11')
  assert.strictEqual(liffUrl(), 'https://liff.line.me/1234-abcd')
  if (old === undefined) delete process.env.LIFF_ID
  else process.env.LIFF_ID = old
})
