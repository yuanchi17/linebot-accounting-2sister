const test = require('node:test')
const assert = require('node:assert')
const { pickNextIds } = require('../src/services/ledger')
const { parse } = require('../src/services/edit')

test('今年還沒有資料：從 0001 開始，一次可取多個', () => {
  assert.deepStrictEqual(pickNextIds([], 2026, 3), ['20260001', '20260002', '20260003'])
})

test('接在今年最大的流水號後面，不受舊的長編號、去年編號影響', () => {
  const ids = ['179216274201', '20250099', '20260001', '20260007']
  assert.deepStrictEqual(pickNextIds(ids, 2026, 2), ['20260008', '20260009'])
  assert.deepStrictEqual(pickNextIds(ids, 2025, 1), ['20250100'])
})

test('超過 9999 筆會自然變長', () => {
  assert.deepStrictEqual(pickNextIds(['20269999'], 2026, 1), ['202610000'])
  assert.deepStrictEqual(pickNextIds(['202610000'], 2026, 1), ['202610001'])
})

test('修改指令接受「修改編號 XXXX」', () => {
  const { id, changes } = parse('修改編號 20260001\n金額 150')
  assert.strictEqual(id, '20260001')
  assert.deepStrictEqual(changes.map(c => [c.field, c.value]), [['money', 150]])
  assert.strictEqual(parse('修改編號 20260001 備註 便當').changes[0].value, '便當')
})
