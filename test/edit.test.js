const test = require('node:test')
const assert = require('node:assert')
const { parse } = require('../src/services/edit')

test('單行：修改 ID 欄位 新值', () => {
  const { id, changes } = parse('修改 123 金額 150')
  assert.strictEqual(id, '123')
  assert.deepStrictEqual(changes.map(c => [c.field, c.value]), [['money', 150]])
})

test('多行：按「修改」帶入的內容可一次改多個欄位，備註可清空', () => {
  const { id, changes } = parse('修改 123\n標題 午餐\n金額 120\n備註 \n日期 2026/11/30')
  assert.strictEqual(id, '123')
  assert.deepStrictEqual(changes.map(c => [c.field, c.value]), [
    ['title', '午餐'], ['money', 120], ['ps', ''], ['date', '2026.11.30'],
  ])
})

test('備註與標題可含空格', () => {
  const { changes } = parse('修改 123\n標題 大 份 便當\n備註 加 滷蛋')
  assert.deepStrictEqual(changes.map(c => c.value), ['大 份 便當', '加 滷蛋'])
})

test('只有 ID、欄位不認得、值不合法都會丟出錯誤', () => {
  assert.throws(() => parse('修改 123'), /修改格式/)
  assert.throws(() => parse('修改 123 顏色 紅'), /不認得欄位/)
  assert.throws(() => parse('修改 123\n金額 abc'), /金額/)
  assert.throws(() => parse('修改 123\n日期 2/30'), /日期/)
})
