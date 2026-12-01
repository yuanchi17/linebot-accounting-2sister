const test = require('node:test')
const assert = require('node:assert')
const { summarize } = require('../src/services/stats')

const rec = (type, title, money) => ({ type, title, money })

test('同標題相加並由大到小排序，只算指定類型', () => {
  const r = summarize([rec('支出', '午餐', 100), rec('支出', '早餐', 50), rec('支出', '午餐', 100), rec('收入', '薪水', 999)], '支出')
  assert.strictEqual(r.total, 250)
  assert.deepStrictEqual(r.items.map(i => [i.title, i.money, i.percent]), [['午餐', 200, 80], ['早餐', 50, 20]])
})

test('10 項以內不出現「其他」', () => {
  const records = Array.from({ length: 10 }, (_, i) => rec('支出', `項目${i}`, 10 + i))
  const r = summarize(records, '支出')
  assert.strictEqual(r.items.length, 10)
  assert.ok(!r.items.some(i => i.title === '其他'))
})

test('超過 10 項：前 9 名加「其他」，總額不變', () => {
  const records = Array.from({ length: 12 }, (_, i) => rec('支出', `項目${i}`, 100 - i))
  const r = summarize(records, '支出')
  assert.strictEqual(r.items.length, 10)
  const other = r.items[9]
  assert.strictEqual(other.title, '其他')
  assert.strictEqual(other.money, 91 + 90 + 89)
  assert.strictEqual(r.items.reduce((s, i) => s + i.money, 0), r.total)
})

test('沒有資料時不會除以 0', () => {
  assert.deepStrictEqual(summarize([], '收入'), { total: 0, items: [] })
})
