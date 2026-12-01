const test = require('node:test')
const assert = require('node:assert')
const { toRecords, LEDGER_HEADERS } = require('../src/services/ledger')
const { handle } = require('../src/services/liffApi')
const flexLedgerList = require('../src/flexMessage/ledgerList')

// Sheets API 會省略列尾的空白儲存格：這筆沒有備註，後面的欄位也都沒有
const SHORT_ROW = [['id', 'date', 'type', 'title', 'money', 'ps', '記錄者'], ['20260001', '2026.11.30', '支出', '午餐', '120']]

test('讀取資料：缺少的欄位是空字串，不是 undefined', () => {
  const [record] = toRecords(SHORT_ROW)
  assert.strictEqual(record.ps, '')
  assert.strictEqual(record.記錄者, '')
  for (const key of LEDGER_HEADERS) assert.notStrictEqual(record[key], undefined, key)
})

test('修改時帶入輸入框的文字不會出現 undefined 或 null', () => {
  const [record] = toRecords(SHORT_ROW)
  for (const r of [record, { id: '1', date: '2026.11.30', title: null, money: 5, ps: undefined }]) {
    const flex = flexLedgerList({ query: { mode: 'month', key: '2026.11' }, records: [r], page: 1 })
    const json = JSON.stringify(flex)
    assert.ok(!/undefined|null/.test(json), json)
  }
  const flex = flexLedgerList({ query: { mode: 'month', key: '2026.11' }, records: [toRecords(SHORT_ROW)[0]], page: 1 })
  assert.match(JSON.stringify(flex), /備註 \\n日期 2026\/11\/30/)
})

test('API 回傳給前端的欄位，null、undefined 都是空字串', async () => {
  const deps = {
    verifyIdToken: async () => 'U1',
    users: { isAllowed: () => true, getName: () => 'x' },
    ledger: {
      normalizeValue: (field, value) => value,
      queryByMonth: async () => [{ id: '1', date: '2026.11.30', type: '支出', title: '午餐', money: 120, ps: null }],
    },
  }
  const { body } = await handle({ method: 'GET', route: '/api/month', query: { month: '2026.11' }, token: 't' }, deps)
  assert.strictEqual(body.records[0].ps, '')
})

test('API 收到 null 的欄位當作空字串（備註可被清空）', async () => {
  const updates = []
  const deps = {
    verifyIdToken: async () => 'U1',
    users: { isAllowed: () => true, getName: () => 'x' },
    ledger: {
      normalizeValue: (field, value) => value,
      findById: async () => ({ id: '1', ps: '便當', title: '午餐' }),
      update: async (id, changes) => { updates.push(changes); return { after: { id, ...changes } } },
    },
  }
  await handle({ method: 'PATCH', route: '/api/records/1', token: 't', body: { ps: null } }, deps)
  assert.deepStrictEqual(updates, [{ ps: '' }])
})
